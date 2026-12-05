import {
	and,
	asc,
	desc,
	eq,
	gte,
	inArray,
	isNotNull,
	ne,
	type SQL,
	sql,
} from "drizzle-orm";

import { db } from "#/database/index";
import {
	mediaItemInstances,
	mediaItems,
	nextUpItemOrder,
	series,
} from "#/database/schema";
import { MediaItemStatus } from "#/lib/enums";
import { fetchCurrentProgressByMediaItemId } from "#/lib/queries/progressQuery.server";
import {
	fetchLatestRatingsByMediaItemId,
	getLatestRating,
} from "#/lib/queries/ratingsQuery.server";
import { buildSeriesItemOrderClauses } from "#/lib/queries/seriesItemOrder.server";
import {
	findFirstMatchAfterIndex,
	findLastIndexWhere,
	getLocalDateString,
} from "#/lib/utils";

/**
 * The currently unfinished instance of each item, as a lateral join — used to
 * order in-progress items by how recently the user started them.
 */
function buildCurrentInstanceLateral(): SQL {
	return sql`LATERAL (
		SELECT ${mediaItemInstances.startedAt} AS started_at
		FROM ${mediaItemInstances}
		WHERE ${mediaItemInstances.mediaItemId} = ${mediaItems.id}
			AND ${mediaItemInstances.startedAt} IS NOT NULL
			AND ${mediaItemInstances.completedAt} IS NULL
		ORDER BY ${mediaItemInstances.id} DESC
		LIMIT 1
	) AS current_instance`;
}

export async function fetchInProgressItems(userId: string) {
	return await db
		.select({
			id: mediaItems.id,
			status: mediaItems.status,
			purchaseStatus: mediaItems.purchaseStatus,
			title: mediaItems.title,
			type: mediaItems.type,
			coverImageUrl: mediaItems.coverImageUrl,
			seriesId: mediaItems.seriesId,
			seriesName: series.name,
		})
		.from(mediaItems)
		.leftJoin(series, eq(mediaItems.seriesId, series.id))
		.leftJoin(buildCurrentInstanceLateral(), sql`true`)
		.where(
			and(
				eq(mediaItems.userId, userId),
				eq(mediaItems.status, MediaItemStatus.IN_PROGRESS),
			),
		)
		.orderBy(
			sql`current_instance.started_at DESC NULLS LAST`,
			asc(mediaItems.sortTitle),
		);
}

export async function fetchRecentlyFinishedItems(userId: string) {
	const thirtyDaysAgo = new Date();
	thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
	const cutoffDate = getLocalDateString(thirtyDaysAgo);

	const items = await db
		.selectDistinctOn([mediaItems.id], {
			id: mediaItems.id,
			status: mediaItems.status,
			purchaseStatus: mediaItems.purchaseStatus,
			title: mediaItems.title,
			type: mediaItems.type,
			coverImageUrl: mediaItems.coverImageUrl,
			seriesId: mediaItems.seriesId,
			seriesName: series.name,
			completedAt: mediaItemInstances.completedAt,
		})
		.from(mediaItemInstances)
		.innerJoin(mediaItems, eq(mediaItemInstances.mediaItemId, mediaItems.id))
		.leftJoin(series, eq(mediaItems.seriesId, series.id))
		.where(
			and(
				eq(mediaItems.userId, userId),
				isNotNull(mediaItemInstances.completedAt),
				gte(mediaItemInstances.completedAt, cutoffDate),
			),
		)
		.orderBy(mediaItems.id, desc(mediaItemInstances.completedAt));

	// Re-sort by completedAt desc after distinct
	return items.sort((a, b) => {
		if (a.completedAt === null) {
			return 1;
		}
		if (b.completedAt === null) {
			return -1;
		}
		return b.completedAt.localeCompare(a.completedAt);
	});
}

export async function fetchExplicitNextUpItems(userId: string) {
	return db
		.select({
			id: mediaItems.id,
			status: mediaItems.status,
			purchaseStatus: mediaItems.purchaseStatus,
			title: mediaItems.title,
			type: mediaItems.type,
			coverImageUrl: mediaItems.coverImageUrl,
			seriesId: mediaItems.seriesId,
			seriesName: series.name,
		})
		.from(mediaItems)
		.leftJoin(series, eq(mediaItems.seriesId, series.id))
		.where(
			and(
				eq(mediaItems.userId, userId),
				eq(mediaItems.status, MediaItemStatus.NEXT_UP),
			),
		)
		.orderBy(asc(mediaItems.sortTitle));
}

export async function fetchNextUpOrderPositions(
	userId: string,
): Promise<Map<number, number>> {
	const rows = await db
		.select({
			mediaItemId: nextUpItemOrder.mediaItemId,
			position: nextUpItemOrder.position,
		})
		.from(nextUpItemOrder)
		.where(eq(nextUpItemOrder.userId, userId));

	return new Map(rows.map((row) => [row.mediaItemId, row.position]));
}

export async function fetchInProgressSeriesIds(
	userId: string,
): Promise<Set<number>> {
	const rows = await db
		.select({ id: series.id })
		.from(series)
		.where(
			and(
				eq(series.userId, userId),
				eq(series.status, MediaItemStatus.IN_PROGRESS),
			),
		);
	return new Set(rows.map((row) => row.id));
}

export async function fetchNextInSeriesItems(
	userId: string,
	inProgressItems: Awaited<ReturnType<typeof fetchInProgressItems>>,
	recentlyFinishedItems: Awaited<ReturnType<typeof fetchRecentlyFinishedItems>>,
	seriesLevelInProgressIds: Set<number>,
) {
	const inProgressSeriesIds = inProgressItems
		.map((item) => item.seriesId)
		.filter((id): id is number => id !== null);

	const recentlyFinishedSeriesIds = recentlyFinishedItems
		.map((item) => item.seriesId)
		.filter((id): id is number => id !== null);

	const uniqueSeriesIds = [
		...new Set([
			...inProgressSeriesIds,
			...recentlyFinishedSeriesIds,
			...seriesLevelInProgressIds,
		]),
	];

	if (uniqueSeriesIds.length === 0) {
		return [];
	}

	const allSeriesItems = await db
		.select({
			id: mediaItems.id,
			status: mediaItems.status,
			purchaseStatus: mediaItems.purchaseStatus,
			title: mediaItems.title,
			type: mediaItems.type,
			coverImageUrl: mediaItems.coverImageUrl,
			seriesId: mediaItems.seriesId,
			seriesName: series.name,
		})
		.from(mediaItems)
		.innerJoin(series, eq(mediaItems.seriesId, series.id))
		.where(
			and(
				eq(mediaItems.userId, userId),
				inArray(mediaItems.seriesId, uniqueSeriesIds),
				ne(series.status, MediaItemStatus.DROPPED),
			),
		)
		.orderBy(mediaItems.seriesId, ...buildSeriesItemOrderClauses());

	// Group all series items by seriesId, preserving DB order
	const allItemsBySeriesId = new Map<number, typeof allSeriesItems>();
	for (const item of allSeriesItems) {
		if (item.seriesId === null) {
			continue;
		}
		if (!allItemsBySeriesId.has(item.seriesId)) {
			allItemsBySeriesId.set(item.seriesId, []);
		}
		const existing = allItemsBySeriesId.get(item.seriesId);
		if (existing) {
			existing.push(item);
		}
	}

	// Build the set of active item IDs (in progress or recently finished)
	const activeItemIds = new Set([
		...inProgressItems.map((item) => item.id),
		...recentlyFinishedItems.map((item) => item.id),
	]);

	// For each series, find the last active item by index, then the first backlog item after it
	const nextInSeriesItems: typeof allSeriesItems = [];
	for (const [seriesId, items] of allItemsBySeriesId.entries()) {
		let lastActiveIndex = findLastIndexWhere(items, (item) =>
			activeItemIds.has(item.id),
		);

		if (lastActiveIndex === -1 && seriesLevelInProgressIds.has(seriesId)) {
			// No recently-active individual items — use the last non-backlog item
			// as the progress point so the next unread item is surfaced correctly.
			lastActiveIndex = findLastIndexWhere(
				items,
				(item) => item.status !== MediaItemStatus.BACKLOG,
			);
		} else if (lastActiveIndex === -1) {
			continue;
		}

		const nextItem = findFirstMatchAfterIndex(
			items,
			lastActiveIndex,
			(item) => item.status === MediaItemStatus.BACKLOG,
		);
		if (nextItem) {
			nextInSeriesItems.push(nextItem);
		}
	}

	return nextInSeriesItems;
}

/**
 * Every item currently in the Next Up section — explicit `NEXT_UP` items plus
 * deduped auto-detected next-in-series picks — in the section's default order
 * (explicit items alphabetically, then auto items). Shared by
 * `fetchDashboardData` and `handleReorderNextUpItems` so both agree on what's
 * actually in the section right now.
 */
async function fetchMergedNextUpItems(
	userId: string,
	inProgressItems: Awaited<ReturnType<typeof fetchInProgressItems>>,
	recentlyFinishedItems: Awaited<ReturnType<typeof fetchRecentlyFinishedItems>>,
	seriesLevelInProgressIds: Set<number>,
) {
	const [explicitNextUpItemsRaw, autoNextInSeriesItemsRaw] = await Promise.all([
		fetchExplicitNextUpItems(userId),
		fetchNextInSeriesItems(
			userId,
			inProgressItems,
			recentlyFinishedItems,
			seriesLevelInProgressIds,
		),
	]);

	const explicitNextUpSeriesIds = new Set(
		explicitNextUpItemsRaw
			.map((item) => item.seriesId)
			.filter((seriesId): seriesId is number => seriesId !== null),
	);
	const dedupedAutoItems = autoNextInSeriesItemsRaw.filter(
		(item) =>
			item.seriesId === null || !explicitNextUpSeriesIds.has(item.seriesId),
	);
	return [...explicitNextUpItemsRaw, ...dedupedAutoItems];
}

/**
 * Sorts by a saved position map; an item with no saved position sorts after
 * every item that has one, keeping its existing relative order among the
 * other unsaved items (stable sort).
 */
function applySavedOrder<T extends { id: number }>(
	items: T[],
	positionsByItemId: Map<number, number>,
): T[] {
	return [...items].sort((a, b) => {
		const positionA = positionsByItemId.get(a.id) ?? Number.POSITIVE_INFINITY;
		const positionB = positionsByItemId.get(b.id) ?? Number.POSITIVE_INFINITY;
		return positionA - positionB;
	});
}

async function attachRatings<T extends { id: number }>(
	items: T[],
): Promise<(T & { rating: number })[]> {
	if (items.length === 0) {
		return items.map((item) => ({ ...item, rating: 0 }));
	}

	const itemIds = items.map((item) => item.id);
	const latestRatings = await fetchLatestRatingsByMediaItemId(itemIds);

	return items.map((item) => ({
		...item,
		rating: getLatestRating(item.id, latestRatings).rating,
	}));
}

async function attachProgress<T extends { id: number }>(
	items: T[],
): Promise<(T & { progressPercent: number | null })[]> {
	if (items.length === 0) {
		return items.map((item) => ({ ...item, progressPercent: null }));
	}

	const itemIds = items.map((item) => item.id);
	const currentProgress = await fetchCurrentProgressByMediaItemId(itemIds);

	return items.map((item) => ({
		...item,
		progressPercent: currentProgress.get(item.id) ?? null,
	}));
}

export async function fetchDashboardData(userId: string) {
	const [
		inProgressItemsRaw,
		recentlyFinishedItemsRaw,
		seriesLevelInProgressIds,
	] = await Promise.all([
		fetchInProgressItems(userId),
		fetchRecentlyFinishedItems(userId),
		fetchInProgressSeriesIds(userId),
	]);

	const [nextUpPositions, mergedNextUpItemsRaw] = await Promise.all([
		fetchNextUpOrderPositions(userId),
		fetchMergedNextUpItems(
			userId,
			inProgressItemsRaw,
			recentlyFinishedItemsRaw,
			seriesLevelInProgressIds,
		),
	]);
	const nextInSeriesItemsRaw = applySavedOrder(
		mergedNextUpItemsRaw,
		nextUpPositions,
	);

	const recentlyFinishedWithoutCompletedAt = recentlyFinishedItemsRaw.map(
		({ completedAt: _completedAt, ...rest }) => rest,
	);

	const [inProgressItemsWithRatings, nextInSeriesItems, recentlyFinishedItems] =
		await Promise.all([
			attachRatings(inProgressItemsRaw),
			attachRatings(nextInSeriesItemsRaw),
			attachRatings(recentlyFinishedWithoutCompletedAt),
		]);
	const inProgressItems = await attachProgress(inProgressItemsWithRatings);

	return { inProgressItems, nextInSeriesItems, recentlyFinishedItems };
}

/**
 * Replaces the caller's whole saved Next Up order outright, the same
 * full-replace shape `handleReorderViewItems` uses for `viewItemOrder`. An
 * order containing an id outside the caller's current Next Up section is
 * refused rather than filtered down, so a stale or mistaken id can't quietly
 * overwrite the saved order with less than the caller intended.
 */
export async function handleReorderNextUpItems(
	userId: string,
	orderedMediaItemIds: number[],
): Promise<void> {
	const [inProgressItems, recentlyFinishedItems, seriesLevelInProgressIds] =
		await Promise.all([
			fetchInProgressItems(userId),
			fetchRecentlyFinishedItems(userId),
			fetchInProgressSeriesIds(userId),
		]);
	const mergedItems = await fetchMergedNextUpItems(
		userId,
		inProgressItems,
		recentlyFinishedItems,
		seriesLevelInProgressIds,
	);
	const validIds = new Set(mergedItems.map((item) => item.id));

	const uniqueIds = [...new Set(orderedMediaItemIds)];
	if (uniqueIds.length !== orderedMediaItemIds.length) {
		throw new Error("Next Up reorder included a duplicate media item id");
	}
	if (uniqueIds.some((id) => !validIds.has(id))) {
		throw new Error(
			"Next Up reorder included an item outside the Next Up section",
		);
	}

	await db.transaction(async (tx) => {
		await tx.delete(nextUpItemOrder).where(eq(nextUpItemOrder.userId, userId));

		if (uniqueIds.length > 0) {
			await tx.insert(nextUpItemOrder).values(
				uniqueIds.map((mediaItemId, position) => ({
					userId,
					mediaItemId,
					position,
				})),
			);
		}
	});
}
