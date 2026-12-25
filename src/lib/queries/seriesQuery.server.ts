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
	creators,
	type FilterAndSortOptions,
	mediaItems,
	type SeriesSortField,
	type SortDirection,
	series,
} from "#/database/schema";
import {
	MediaItemStatus,
	type MediaItemType,
	NextItemStatus,
	PurchaseStatus,
} from "#/lib/enums";
import {
	fetchLatestRatingsByMediaItemId,
	parseRatingColumn,
} from "#/lib/queries/ratingsQuery.server";
import { buildSeriesItemOrderClauses } from "#/lib/queries/seriesItemOrder.server";
import { inferSeriesStatus } from "#/lib/queries/seriesStatus";
import { MAX_QUERY_LIMIT } from "#/lib/queries/types";
import { getLocalDateString } from "#/lib/utils";

// ---------------------------------------------------------------------------
// runSeriesQuery
// ---------------------------------------------------------------------------

export type SeriesCoverItem = {
	coverImageUrl: string | null;
	title: string;
};

export type SeriesQueryItem = {
	id: number;
	name: string;
	type: MediaItemType;
	status: MediaItemStatus;
	rating: number;
	isOngoing: boolean;
	nextItemStatus: NextItemStatus | null;
	itemCount: number;
	finishedItemCount: number;
	coverItems: SeriesCoverItem[];
	expectedReleaseDate: string | null;
	creatorName: string | null;
};

const PAGE_SIZE = 48;

/** Matches series by name, or by any item's title/author/director/creator/developer, within the series' own items. */
function buildTitleQueryCondition(titleQuery: string, userId: string) {
	return or(
		ilike(series.name, `%${titleQuery}%`),
		exists(
			db
				.select({ one: sql`1` })
				.from(mediaItems)
				.where(
					and(
						eq(mediaItems.seriesId, series.id),
						eq(mediaItems.userId, userId),
						or(
							ilike(mediaItems.title, `%${titleQuery}%`),
							sql`${mediaItems.metadata}->>'author' ILIKE ${`%${titleQuery}%`}`,
							sql`${mediaItems.metadata}->>'director' ILIKE ${`%${titleQuery}%`}`,
							sql`${mediaItems.metadata}->>'creator' ILIKE ${`%${titleQuery}%`}`,
							sql`${mediaItems.metadata}->>'developer' ILIKE ${`%${titleQuery}%`}`,
						),
					),
				),
		),
	);
}

function buildSeriesQueryConditions(
	filters: FilterAndSortOptions,
	userId: string,
) {
	return [
		eq(series.userId, userId),
		filters.mediaTypes?.length
			? inArray(series.type, filters.mediaTypes)
			: undefined,
		filters.statuses?.length
			? inArray(series.status, filters.statuses)
			: undefined,
		filters.isSeriesOngoing !== undefined
			? eq(series.isOngoing, filters.isSeriesOngoing)
			: undefined,
		filters.titleQuery
			? buildTitleQueryCondition(filters.titleQuery, userId)
			: undefined,
	].filter((condition) => condition !== undefined);
}

function sqlSortDirection(sortDirection: SortDirection) {
	return sql.raw(sortDirection === "asc" ? "ASC" : "DESC");
}

type SeriesOrderClauseDeps = {
	dir: typeof asc;
	sortDirection: SortDirection;
	itemCountSql: ReturnType<typeof sql>;
	nextItemStatusRankSql: ReturnType<typeof sql>;
};

const SERIES_ORDER_CLAUSE_BUILDERS = {
	name: ({ dir }: SeriesOrderClauseDeps) => [
		dir(series.sortName),
		asc(series.id),
	],
	updatedAt: ({ dir }: SeriesOrderClauseDeps) => [
		dir(series.updatedAt),
		asc(series.id),
	],
	status: ({ dir }: SeriesOrderClauseDeps) => [
		dir(series.statusSortOrder),
		asc(series.sortName),
		asc(series.id),
	],
	nextItemStatus: ({
		nextItemStatusRankSql,
		sortDirection,
	}: SeriesOrderClauseDeps) => [
		sql`${nextItemStatusRankSql} ${sqlSortDirection(sortDirection)} NULLS LAST`,
		asc(series.sortName),
		asc(series.id),
	],
	rating: ({ sortDirection }: SeriesOrderClauseDeps) => [
		sql`${series.rating} ${sqlSortDirection(sortDirection)} NULLS LAST`,
		asc(series.sortName),
		asc(series.id),
	],
	itemCount: ({ itemCountSql, sortDirection }: SeriesOrderClauseDeps) => [
		sql`${itemCountSql} ${sqlSortDirection(sortDirection)} NULLS LAST`,
		asc(series.sortName),
		asc(series.id),
	],
} satisfies Record<SeriesSortField, (deps: SeriesOrderClauseDeps) => unknown[]>;

function buildSeriesQueryOrderClauses(
	sortBy: SeriesSortField,
	sortDirection: SortDirection,
	deps: Omit<SeriesOrderClauseDeps, "sortDirection">,
) {
	return SERIES_ORDER_CLAUSE_BUILDERS[sortBy]({ ...deps, sortDirection });
}

export async function runSeriesQuery(
	filters: FilterAndSortOptions,
	userId: string,
	offset = 0,
	limit: number = PAGE_SIZE,
): Promise<{ items: SeriesQueryItem[]; hasMore: boolean }> {
	const pageLimit = Math.min(limit, MAX_QUERY_LIMIT);
	const conditions = buildSeriesQueryConditions(filters, userId);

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
	// jsonb_agg doesn't guarantee input order on its own, so rank first, then aggregate
	// ordered by that rank, rather than relying on the inner SELECT's own ORDER BY.
	// Titles travel alongside each cover (rather than as a parallel array) so a
	// missing cover can still show which item it belongs to.
	const coverItemsSql = sql<SeriesCoverItem[]>`(
		SELECT COALESCE(
			jsonb_agg(
				jsonb_build_object(
					'coverImageUrl', ranked.cover_image_url,
					'title', ranked.title
				)
				ORDER BY ranked.rn
			),
			'[]'::jsonb
		)
		FROM (
			SELECT
				${mediaItems.coverImageUrl} AS cover_image_url,
				${mediaItems.title} AS title,
				ROW_NUMBER() OVER (
					ORDER BY ${sql.join(buildSeriesItemOrderClauses(), sql`, `)}
				) AS rn
			FROM ${mediaItems}
			WHERE ${mediaItems.seriesId} = ${sql.raw('"series"."id"')}
				AND ${mediaItems.userId} = ${userId}
		) ranked
		WHERE ranked.rn <= 4
	)`;

	// A series only has one "creator" when every one of its items shares the
	// same non-null creatorId — mirrors getSharedCreator's in-memory rule
	// (seriesDetailsHeader.ts), just computed here as a correlated subquery
	// instead of over an already-loaded items array.
	const creatorNameSql = sql<string | null>`(
		SELECT CASE
			WHEN COUNT(*) FILTER (WHERE ${mediaItems.creatorId} IS NULL) = 0
				AND COUNT(DISTINCT ${mediaItems.creatorId}) = 1
			THEN MAX(${creators.name})
			ELSE NULL
		END
		FROM ${mediaItems}
		LEFT JOIN ${creators} ON ${sql.raw('"creators"."id"')} = ${mediaItems.creatorId}
		WHERE ${mediaItems.seriesId} = ${sql.raw('"series"."id"')}
			AND ${sql.raw('"media_items"."user_id"')} = ${userId}
	)`;

	const expectedReleaseDateSql = sql<string | null>`(
		SELECT MIN(${mediaItems.expectedReleaseDate})
		FROM ${mediaItems}
		WHERE ${mediaItems.seriesId} = ${sql.raw('"series"."id"')}
			AND ${mediaItems.userId} = ${userId}
			AND ${mediaItems.status} = ${MediaItemStatus.WAITING_FOR_NEXT_RELEASE}
	)`;

	// Derives what used to be the stored `nextItemStatus` column at read time,
	// mirroring deriveNextItemStatus/findNextSeriesItem: the first backlog item
	// after the last engaged one (or the first item if nothing is engaged yet)
	// wins and reports its purchase state; only when no such item exists do we
	// fall back to "waiting for release", and only when every active (non-done)
	// item shares that status — mirroring inferSeriesStatus's own rule. This
	// deliberately does not consult series.status — that column can be stale
	// (syncSeriesStatus leaves it untouched once every item regresses to
	// BACKLOG), so it can't stand in for "is the next item actually still
	// waiting for release".
	const nextItemStatusSql = sql<NextItemStatus | null>`(
		WITH ranked AS (
			SELECT
				${mediaItems.status} AS status,
				${mediaItems.purchaseStatus} AS purchase_status,
				ROW_NUMBER() OVER (
					ORDER BY ${sql.join(buildSeriesItemOrderClauses(), sql`, `)}
				) AS rn
			FROM ${mediaItems}
			WHERE ${mediaItems.seriesId} = ${sql.raw('"series"."id"')}
				AND ${mediaItems.userId} = ${userId}
		),
		last_engaged AS (
			SELECT MAX(rn) AS rn FROM ranked WHERE status <> ${MediaItemStatus.BACKLOG}
		),
		next_backlog AS (
			SELECT purchase_status
			FROM ranked, last_engaged
			WHERE (last_engaged.rn IS NULL AND ranked.rn = 1)
				OR (ranked.status = ${MediaItemStatus.BACKLOG} AND ranked.rn > last_engaged.rn)
			ORDER BY ranked.rn ASC
			LIMIT 1
		)
		SELECT CASE
			WHEN EXISTS (SELECT 1 FROM next_backlog) THEN (
				SELECT CASE
					WHEN purchase_status = ${PurchaseStatus.PURCHASED}
						OR purchase_status = ${PurchaseStatus.FREE}
						THEN ${NextItemStatus.PURCHASED}
					ELSE ${NextItemStatus.AVAILABLE}
				END
				FROM next_backlog
			)
			WHEN EXISTS (
				SELECT 1 FROM ranked
				WHERE status NOT IN (${MediaItemStatus.COMPLETED}, ${MediaItemStatus.DROPPED})
			) AND NOT EXISTS (
				SELECT 1 FROM ranked
				WHERE status NOT IN (${MediaItemStatus.COMPLETED}, ${MediaItemStatus.DROPPED})
					AND status <> ${MediaItemStatus.WAITING_FOR_NEXT_RELEASE}
			) THEN ${NextItemStatus.WAITING_FOR_RELEASE}
			ELSE NULL
		END
	)`;

	const nextItemStatusRankSql = sql`(
		CASE ${nextItemStatusSql}
			WHEN ${NextItemStatus.PURCHASED} THEN 0
			WHEN ${NextItemStatus.AVAILABLE} THEN 1
			WHEN ${NextItemStatus.WAITING_FOR_RELEASE} THEN 2
			ELSE 99
		END
	)`;

	const dbOrderClauses = buildSeriesQueryOrderClauses(sortBy, sortDirection, {
		dir,
		itemCountSql,
		nextItemStatusRankSql,
	});

	const rawRows = await db
		.select({
			id: series.id,
			name: series.name,
			type: series.type,
			status: series.status,
			rating: series.rating,
			isOngoing: series.isOngoing,
			nextItemStatus: nextItemStatusSql,
			itemCount: itemCountSql,
			finishedItemCount: finishedItemCountSql,
			coverItems: coverItemsSql,
			expectedReleaseDate: expectedReleaseDateSql,
			creatorName: creatorNameSql,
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

type SeriesStatusRow = { status: MediaItemStatus; isOngoing: boolean };

/** A series the user chose to keep "waiting" shouldn't silently complete just because an unrelated, already-finished item was touched again. */
function isStuckWaitingForRelease(
	seriesRow: SeriesStatusRow,
	inferredStatus: MediaItemStatus,
): boolean {
	if (inferredStatus !== MediaItemStatus.COMPLETED) return false;
	if (seriesRow.status !== MediaItemStatus.WAITING_FOR_NEXT_RELEASE) {
		return false;
	}
	return seriesRow.isOngoing;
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
		.select({ status: series.status, isOngoing: series.isOngoing })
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

	const hasSeriesStatusChanged = newStatus !== seriesRow.status;
	const seriesUpdates: Partial<typeof series.$inferInsert> = {
		status: newStatus,
		rating: newRating,
		...(hasSeriesStatusChanged && {
			statusChangedAt: getLocalDateString(new Date()),
		}),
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
		.select({ name: series.name, isOngoing: series.isOngoing })
		.from(series)
		.where(and(eq(series.id, seriesId), eq(series.userId, userId)));
	if (!seriesRow || !seriesRow.isOngoing) return null;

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

/**
 * Demotes an explicit NEXT_UP item back to BACKLOG once the user has moved
 * past it — true series order is the authority, not which item was manually
 * marked. An explicit NEXT_UP still ahead of justChangedItemId is left alone.
 */
export async function demoteStaleNextUpItems(
	seriesId: number,
	userId: string,
	justChangedItemId: number,
): Promise<void> {
	const items = await db
		.select({ id: mediaItems.id, status: mediaItems.status })
		.from(mediaItems)
		.where(
			and(eq(mediaItems.seriesId, seriesId), eq(mediaItems.userId, userId)),
		)
		.orderBy(...buildSeriesItemOrderClauses());

	const changedIndex = items.findIndex((item) => item.id === justChangedItemId);
	if (changedIndex === -1) return;

	const staleIds = items
		.slice(0, changedIndex)
		.filter((item) => item.status === MediaItemStatus.NEXT_UP)
		.map((item) => item.id);

	if (staleIds.length === 0) return;

	await db
		.update(mediaItems)
		.set({ status: MediaItemStatus.BACKLOG })
		.where(
			and(inArray(mediaItems.id, staleIds), eq(mediaItems.userId, userId)),
		);
}
