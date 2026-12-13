import { eq, inArray } from "drizzle-orm";

import { db } from "#/database/index";
import { creators, mediaItemCreators } from "#/database/schema";

/**
 * Replaces every creator linked to a media item with exactly `creatorIds`, in
 * the given order. Used both on import (to link every co-author) and on a
 * manual single-creator edit (to collapse back down to one).
 */
export async function syncMediaItemCreators(
	mediaItemId: number,
	creatorIds: readonly number[],
): Promise<void> {
	await db
		.delete(mediaItemCreators)
		.where(eq(mediaItemCreators.mediaItemId, mediaItemId));

	if (creatorIds.length === 0) return;

	await db.insert(mediaItemCreators).values(
		creatorIds.map((creatorId, position) => ({
			mediaItemId,
			creatorId,
			position,
		})),
	);
}

/** Every creator linked to a media item, in credited order. */
export function getMediaItemCreators(
	mediaItemId: number,
): Promise<Array<{ id: number; name: string }>> {
	return db
		.select({ id: creators.id, name: creators.name })
		.from(mediaItemCreators)
		.innerJoin(creators, eq(mediaItemCreators.creatorId, creators.id))
		.where(eq(mediaItemCreators.mediaItemId, mediaItemId))
		.orderBy(mediaItemCreators.position);
}

/** Every creator linked to each of the given media items, in credited order. */
export async function getMediaItemCreatorsForItems(
	mediaItemIds: readonly number[],
): Promise<Map<number, Array<{ id: number; name: string }>>> {
	if (mediaItemIds.length === 0) return new Map();

	const rows = await db
		.select({
			mediaItemId: mediaItemCreators.mediaItemId,
			id: creators.id,
			name: creators.name,
		})
		.from(mediaItemCreators)
		.innerJoin(creators, eq(mediaItemCreators.creatorId, creators.id))
		.where(inArray(mediaItemCreators.mediaItemId, mediaItemIds))
		.orderBy(mediaItemCreators.position);

	const byItemId = new Map<number, Array<{ id: number; name: string }>>();
	for (const row of rows) {
		const list = byItemId.get(row.mediaItemId) ?? [];
		list.push({ id: row.id, name: row.name });
		byItemId.set(row.mediaItemId, list);
	}
	return byItemId;
}
