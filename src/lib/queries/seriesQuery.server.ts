import {
	and,
	asc,
	desc,
	eq,
	exists,
	ilike,
	inArray,
	or,
	sql,
} from "drizzle-orm";

import { db } from "#/database/index";
import {
	type FilterAndSortOptions,
	mediaItems,
	type SeriesSortField,
	series,
} from "#/database/schema";
import {
	MediaItemStatus,
	type MediaItemType,
	NextItemStatus,
} from "#/lib/enums";
import {
	fetchLatestRatingsByMediaItemId,
	parseRatingColumn,
} from "#/lib/queries/ratingsQuery.server";
import { inferSeriesStatus } from "#/lib/queries/seriesStatus";
import { MAX_QUERY_LIMIT } from "#/lib/queries/types";
import { findFirstMatchAfterIndex, findLastIndexWhere } from "#/lib/utils";

// ---------------------------------------------------------------------------
// runSeriesQuery
// ---------------------------------------------------------------------------

export type SeriesQueryItem = {
	id: number;
	name: string;
	type: MediaItemType;
	status: MediaItemStatus;
	rating: number;
	isComplete: boolean;
	nextItemStatus: NextItemStatus | null;
	itemCount: number;
	finishedItemCount: number;
	coverImageUrls: (string | null)[];
};

const PAGE_SIZE = 48;

export async function runSeriesQuery(
	filters: FilterAndSortOptions,
	userId: string,
	offset: number = 0,
	limit: number = PAGE_SIZE,
): Promise<{ items: SeriesQueryItem[]; hasMore: boolean }> {
	const pageLimit = Math.min(limit, MAX_QUERY_LIMIT);
	const conditions = [
		eq(series.userId, userId),
		filters.mediaTypes?.length
			? inArray(series.type, filters.mediaTypes)
			: undefined,
		filters.statuses?.length
			? inArray(series.status, filters.statuses)
			: undefined,
		filters.isSeriesComplete !== undefined
			? eq(series.isComplete, filters.isSeriesComplete)
			: undefined,
		filters.titleQuery
			? or(
					ilike(series.name, `%${filters.titleQuery}%`),
					exists(
						db
							.select({ one: sql`1` })
							.from(mediaItems)
							.where(
								and(
									eq(mediaItems.seriesId, series.id),
									eq(mediaItems.userId, userId),
									or(
										ilike(mediaItems.title, `%${filters.titleQuery}%`),
										sql`${mediaItems.metadata}->>'author' ILIKE ${`%${filters.titleQuery}%`}`,
										sql`${mediaItems.metadata}->>'director' ILIKE ${`%${filters.titleQuery}%`}`,
										sql`${mediaItems.metadata}->>'creator' ILIKE ${`%${filters.titleQuery}%`}`,
										sql`${mediaItems.metadata}->>'developer' ILIKE ${`%${filters.titleQuery}%`}`,
									),
								),
							),
					),
				)
			: undefined,
	].filter((c) => c !== undefined);

	const sortBy = (filters.sortBy as SeriesSortField | undefined) ?? "name";
	const sortDirection = filters.sortDirection ?? "asc";
	const dir = sortDirection === "asc" ? asc : desc;

	// Correlated subquery for item count — avoids a separate aggregation query
	// and enables SQL-level sorting by itemCount.
	// NOTE: ${series.id} cannot be used directly here — Drizzle strips the table
	// qualifier in query-builder context, so it becomes bare "id" which PostgreSQL
	// resolves to media_items.id inside the subquery instead of series.id.
	// sql.raw forces the fully-qualified reference needed for correct correlation.
	const itemCountSql = sql<number>`(
		SELECT COUNT(*)::int
		FROM ${mediaItems}
		WHERE ${mediaItems.seriesId} = ${sql.raw('"series"."id"')}
			AND ${mediaItems.userId} = ${userId}
	)`;

	const finishedItemCountSql = sql<number>`(
		SELECT COUNT(*)::int
		FROM ${mediaItems}
		WHERE ${mediaItems.seriesId} = ${sql.raw('"series"."id"')}
			AND ${mediaItems.userId} = ${userId}
			AND ${mediaItems.status} = ${MediaItemStatus.COMPLETED}
	)`;

	// Ordered the same way getNextItemInSeries already orders a series' items, capped at 4.
	// array_agg doesn't guarantee input order on its own, so rank first, then aggregate
	// ordered by that rank, rather than relying on the inner SELECT's own ORDER BY.
	const coverImageUrlsSql = sql<(string | null)[]>`(
		SELECT COALESCE(array_agg(ranked.cover_image_url ORDER BY ranked.rn), '{}')
		FROM (
			SELECT
				${mediaItems.coverImageUrl} AS cover_image_url,
				ROW_NUMBER() OVER (
					ORDER BY (NULLIF(${mediaItems.metadata}->>'seriesBookNumber', ''))::float ASC NULLS LAST,
						${mediaItems.releaseDate} ASC,
						${mediaItems.sortTitle} ASC
				) AS rn
			FROM ${mediaItems}
			WHERE ${mediaItems.seriesId} = ${sql.raw('"series"."id"')}
				AND ${mediaItems.userId} = ${userId}
		) ranked
		WHERE ranked.rn <= 4
	)`;

	const dbOrderClauses =
		sortBy === "updatedAt"
			? [dir(series.updatedAt)]
			: sortBy === "status"
				? [dir(series.statusSortOrder), asc(series.sortName)]
				: sortBy === "nextItemStatus"
					? [
							sql`${series.nextItemStatusSortOrder} ${sql.raw(sortDirection === "asc" ? "ASC" : "DESC")} NULLS LAST`,
							asc(series.sortName),
						]
					: sortBy === "rating"
						? [
								sql`${series.rating} ${sql.raw(sortDirection === "asc" ? "ASC" : "DESC")} NULLS LAST`,
								asc(series.sortName),
							]
						: sortBy === "itemCount"
							? [
									sql`${itemCountSql} ${sql.raw(sortDirection === "asc" ? "ASC" : "DESC")} NULLS LAST`,
									asc(series.sortName),
								]
							: [dir(series.sortName)];

	const rawRows = await db
		.select({
			id: series.id,
			name: series.name,
			type: series.type,
			status: series.status,
			rating: series.rating,
			isComplete: series.isComplete,
			nextItemStatus: series.nextItemStatus,
			itemCount: itemCountSql,
			finishedItemCount: finishedItemCountSql,
			coverImageUrls: coverImageUrlsSql,
		})
		.from(series)
		.where(and(...conditions))
		.orderBy(...dbOrderClauses)
		.limit(pageLimit + 1)
		.offset(offset);

	const hasMore = rawRows.length > pageLimit;
	const pageRows = rawRows.slice(0, pageLimit);

	const items = pageRows.map((s) => ({
		...s,
		rating: parseRatingColumn(s.rating),
	}));

	return { items, hasMore };
}

// ---------------------------------------------------------------------------
// findNextSeriesItem / getNextItemInSeries
// ---------------------------------------------------------------------------

/**
 * Pure function: given an already-sorted list of series items, return the next
 * item the user should pick up. "Next" means the first BACKLOG item after the
 * last item the user has engaged with (any status other than BACKLOG).
 *
 * If no item has been engaged with yet (all are BACKLOG), returns the first
 * item in the list — the logical starting point for a new series.
 *
 * Returns null when the list is empty or no BACKLOG items remain after the
 * last engaged item.
 */
export function findNextSeriesItem(
	items: Array<{ id: number; status: MediaItemStatus; purchaseStatus: string }>,
): { id: number; purchaseStatus: string } | null {
	if (items.length === 0) {
		return null;
	}

	const lastEngagedIndex = findLastIndexWhere(
		items,
		(item) => item.status !== MediaItemStatus.BACKLOG,
	);

	if (lastEngagedIndex === -1) {
		// No item has been engaged with — return the first item as the starting point.
		return items[0] ?? null;
	}

	const nextItem = findFirstMatchAfterIndex(
		items,
		lastEngagedIndex,
		(item) => item.status === MediaItemStatus.BACKLOG,
	);

	return nextItem ?? null;
}

export async function getNextItemInSeries(
	seriesId: number,
	userId: string,
): Promise<{ id: number; purchaseStatus: string } | null> {
	const items = await db
		.select({
			id: mediaItems.id,
			status: mediaItems.status,
			purchaseStatus: mediaItems.purchaseStatus,
		})
		.from(mediaItems)
		.where(
			and(eq(mediaItems.seriesId, seriesId), eq(mediaItems.userId, userId)),
		)
		.orderBy(
			sql`(NULLIF(${mediaItems.metadata}->>'seriesBookNumber', ''))::float ASC NULLS LAST`,
			asc(mediaItems.releaseDate),
			asc(mediaItems.sortTitle),
		);

	return findNextSeriesItem(items);
}

// ---------------------------------------------------------------------------
// syncSeriesStatus
// ---------------------------------------------------------------------------

/** Average rating across an about-to-complete series' items, or null if none are rated. */
export async function computeCompletedSeriesRating(
	itemIds: number[],
): Promise<string | null> {
	const latestRatings = await fetchLatestRatingsByMediaItemId(itemIds);

	// A cleared rating is stored as 0 (not NULL) by the instance editor, so it
	// must be excluded here too or it drags the average toward zero.
	const ratings = Array.from(latestRatings.values())
		.map((r) => r.rating)
		.filter((r) => r > 0);
	if (ratings.length === 0) return null;

	const average = ratings.reduce((sum, r) => sum + r, 0) / ratings.length;
	return average.toFixed(1);
}

/** What the series' nextItemStatus should become now that its status is newStatus. */
async function resolveNextItemStatus(
	seriesId: number,
	userId: string,
	newStatus: MediaItemStatus,
): Promise<NextItemStatus | null> {
	if (newStatus === MediaItemStatus.COMPLETED) return null;
	if (newStatus === MediaItemStatus.WAITING_FOR_NEXT_RELEASE) {
		return NextItemStatus.WAITING_FOR_RELEASE;
	}

	// Leaving WAITING_FOR_NEXT_RELEASE for any other status clears a stale
	// "waiting for release" marker, but leaves PURCHASED/AVAILABLE markers
	// alone since those are set independently via updateNextItemStatus.
	const [current] = await db
		.select({ nextItemStatus: series.nextItemStatus })
		.from(series)
		.where(and(eq(series.id, seriesId), eq(series.userId, userId)));
	return current?.nextItemStatus === NextItemStatus.WAITING_FOR_RELEASE
		? null
		: (current?.nextItemStatus ?? null);
}

type SeriesStatusRow = { status: MediaItemStatus; isComplete: boolean };

/** A series the user chose to keep "waiting" shouldn't silently complete just because an unrelated, already-finished item was touched again. */
function isStuckWaitingForRelease(
	seriesRow: SeriesStatusRow,
	inferredStatus: MediaItemStatus,
): boolean {
	if (inferredStatus !== MediaItemStatus.COMPLETED) return false;
	if (seriesRow.status !== MediaItemStatus.WAITING_FOR_NEXT_RELEASE) {
		return false;
	}
	return !seriesRow.isComplete;
}

function isBlockedFromCompleting(
	seriesRow: SeriesStatusRow,
	inferredStatus: MediaItemStatus,
	allowCompleting: boolean,
): boolean {
	if (allowCompleting) return false;
	if (inferredStatus !== MediaItemStatus.COMPLETED) return false;
	return seriesRow.status !== MediaItemStatus.COMPLETED;
}

function resolveSeriesStatusAfterSync(
	inferredStatus: MediaItemStatus,
	seriesRow: SeriesStatusRow,
	allowCompleting: boolean,
): MediaItemStatus {
	if (isStuckWaitingForRelease(seriesRow, inferredStatus))
		return seriesRow.status;
	if (isBlockedFromCompleting(seriesRow, inferredStatus, allowCompleting)) {
		return seriesRow.status;
	}
	return inferredStatus;
}

function resolveSeriesRating(
	newStatus: MediaItemStatus,
	itemIds: number[],
): Promise<string | null> {
	if (newStatus !== MediaItemStatus.COMPLETED) return Promise.resolve(null);
	return computeCompletedSeriesRating(itemIds);
}

export async function syncSeriesStatus(
	seriesId: number,
	userId: string,
	{ allowCompleting = true }: { allowCompleting?: boolean } = {},
) {
	const [seriesRow] = await db
		.select({ status: series.status, isComplete: series.isComplete })
		.from(series)
		.where(and(eq(series.id, seriesId), eq(series.userId, userId)));
	if (!seriesRow) return;

	const items = await db
		.select({ id: mediaItems.id, status: mediaItems.status })
		.from(mediaItems)
		.where(
			and(eq(mediaItems.seriesId, seriesId), eq(mediaItems.userId, userId)),
		);
	if (items.length === 0) return;

	const inferredStatus = inferSeriesStatus(
		items.map((i) => i.status),
		seriesRow.status,
	);
	if (inferredStatus === null) return;

	const newStatus = resolveSeriesStatusAfterSync(
		inferredStatus,
		seriesRow,
		allowCompleting,
	);
	const newRating = await resolveSeriesRating(
		newStatus,
		items.map((item) => item.id),
	);

	const seriesUpdates: Partial<typeof series.$inferInsert> = {
		status: newStatus,
		rating: newRating,
		nextItemStatus: await resolveNextItemStatus(seriesId, userId, newStatus),
	};

	await db
		.update(series)
		.set(seriesUpdates)
		.where(and(eq(series.id, seriesId), eq(series.userId, userId)));
}

export type SeriesCompletionConfirmation = {
	seriesId: number;
	seriesName: string;
};

/** Would syncing this series right now complete it while it's still "Ongoing"? */
async function checkSeriesCompletionConfirmation(
	seriesId: number,
	userId: string,
): Promise<SeriesCompletionConfirmation | null> {
	const [seriesRow] = await db
		.select({ name: series.name, isComplete: series.isComplete })
		.from(series)
		.where(and(eq(series.id, seriesId), eq(series.userId, userId)));
	if (!seriesRow || seriesRow.isComplete) return null;

	const items = await db
		.select({ status: mediaItems.status })
		.from(mediaItems)
		.where(
			and(eq(mediaItems.seriesId, seriesId), eq(mediaItems.userId, userId)),
		);

	const wouldComplete =
		inferSeriesStatus(items.map((i) => i.status)) === MediaItemStatus.COMPLETED;
	return wouldComplete ? { seriesId, seriesName: seriesRow.name } : null;
}

/**
 * Drop-in replacement for `syncSeriesStatus` at call sites where a human is
 * actively waiting on the result. When the item just transitioned into
 * COMPLETED and that would complete an "Ongoing" series, holds off syncing and
 * returns a confirmation payload instead; the series' status is left untouched
 * until the user resolves it (via `updateSeriesStatus` or
 * `confirmSeriesCompletion`).
 */
export async function syncSeriesStatusWithCompletionConfirmation(
	seriesId: number,
	userId: string,
	isItemNewlyCompleting: boolean,
): Promise<SeriesCompletionConfirmation | null> {
	if (isItemNewlyCompleting) {
		const confirmation = await checkSeriesCompletionConfirmation(
			seriesId,
			userId,
		);
		if (confirmation) return confirmation;
	}
	await syncSeriesStatus(seriesId, userId);
	return null;
}
