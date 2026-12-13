import { notFound } from "@tanstack/react-router";
import { and, eq } from "drizzle-orm";

import { db } from "#/database/index";
import { creators, mediaItems, series } from "#/database/schema";
import { getMediaItemCreatorsForItems } from "#/lib/queries/mediaItemCreatorsQuery.server";
import { attachRatingsAndProgress } from "#/lib/queries/ratingsAndProgressQuery.server";
import { parseRatingColumn } from "#/lib/queries/ratingsQuery.server";
import { buildSeriesItemOrderClauses } from "#/lib/queries/seriesItemOrder.server";
import { deriveNextItemStatus } from "#/lib/queries/seriesStatus";

/**
 * The read half of the series details screen.
 *
 * This file uses the .server.ts convention — it must never be statically
 * imported by client-side code. Import it only from server function handler
 * bodies or other server-only modules.
 */

export async function getSeriesDetailsForUser(
	seriesId: number,
	userId: string,
) {
	const [row] = await db
		.select()
		.from(series)
		.where(and(eq(series.id, seriesId), eq(series.userId, userId)));

	if (!row) throw notFound();

	const items = await db
		.select({
			id: mediaItems.id,
			status: mediaItems.status,
			purchaseStatus: mediaItems.purchaseStatus,
			expectedReleaseDate: mediaItems.expectedReleaseDate,
			title: mediaItems.title,
			type: mediaItems.type,
			coverImageUrl: mediaItems.coverImageUrl,
			metadata: mediaItems.metadata,
			creatorId: mediaItems.creatorId,
			creatorName: creators.name,
		})
		.from(mediaItems)
		.leftJoin(creators, eq(mediaItems.creatorId, creators.id))
		.where(
			and(eq(mediaItems.seriesId, seriesId), eq(mediaItems.userId, userId)),
		)
		.orderBy(...buildSeriesItemOrderClauses());

	if (items.length === 0) {
		return {
			...row,
			rating: parseRatingColumn(row.rating),
			items: [],
			nextItemStatus: deriveNextItemStatus([]),
		};
	}

	const creatorsByItemId = await getMediaItemCreatorsForItems(
		items.map((item) => item.id),
	);
	const itemsWithCreators = items.map((item) => ({
		...item,
		creators: creatorsByItemId.get(item.id) ?? [],
	}));
	const itemsWithRatings = await attachRatingsAndProgress(itemsWithCreators);

	return {
		...row,
		rating: parseRatingColumn(row.rating),
		items: itemsWithRatings,
		nextItemStatus: deriveNextItemStatus(items),
	};
}
