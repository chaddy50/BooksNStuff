import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("#/database/index", async () => {
	const { testDb } = await import("#/tests/integration/db");
	return { db: testDb };
});
vi.mock("#/features/screens/auth", () => ({ auth: {} }));

import {
	type Creator,
	creators,
	type FilterAndSortOptions,
	mediaItemCreators,
	mediaItems,
	views,
} from "#/database/schema";
import { MediaItemType } from "#/lib/enums";
import { testDb } from "#/tests/integration/db";
import {
	insertCreator,
	insertMediaItem,
	insertMediaItemCreator,
	insertView,
	truncateAll,
} from "#/tests/integration/helpers";
import {
	findOrCreateCreator,
	getCreatorsWithUsage,
	mergeCreators,
} from "../creatorDetails.server";

const USER_A = "user-a";
const USER_B = "user-b";

beforeEach(() => truncateAll());

async function readCreatorRow(creatorId: number): Promise<Creator | undefined> {
	const [row] = await testDb
		.select()
		.from(creators)
		.where(eq(creators.id, creatorId));
	return row;
}

async function readCreatorIdForItem(itemId: number): Promise<number | null> {
	const [row] = await testDb
		.select({ creatorId: mediaItems.creatorId })
		.from(mediaItems)
		.where(eq(mediaItems.id, itemId));

	if (!row) throw new Error(`Media item ${itemId} not found`);
	return row.creatorId;
}

async function readCreditedCreatorIds(itemId: number): Promise<number[]> {
	const rows = await testDb
		.select({ creatorId: mediaItemCreators.creatorId })
		.from(mediaItemCreators)
		.where(eq(mediaItemCreators.mediaItemId, itemId));
	return rows.map((row) => row.creatorId);
}

async function readItemMetadata(
	itemId: number,
): Promise<Record<string, unknown> | null> {
	const [row] = await testDb
		.select({ metadata: mediaItems.metadata })
		.from(mediaItems)
		.where(eq(mediaItems.id, itemId));

	if (!row) throw new Error(`Media item ${itemId} not found`);
	return row.metadata;
}

async function readViewFilters(viewId: number): Promise<FilterAndSortOptions> {
	const [row] = await testDb
		.select({ filters: views.filters })
		.from(views)
		.where(eq(views.id, viewId));

	if (!row) throw new Error(`View ${viewId} not found`);
	return row.filters;
}

async function readUsage(userId: string) {
	const rows = await getCreatorsWithUsage(userId);
	return rows.map((row) => ({ name: row.name, itemCount: row.itemCount }));
}

describe("mergeCreators", () => {
	it("repoints every item on the source onto the target and deletes the source row", async () => {
		const sourceId = await insertCreator({ userId: USER_A, name: "Old Name" });
		const targetId = await insertCreator({ userId: USER_A, name: "Survivor" });
		const firstItemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			creatorId: sourceId,
		});
		const secondItemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			creatorId: sourceId,
		});

		await mergeCreators(sourceId, targetId, USER_A);

		expect(await readCreatorIdForItem(firstItemId)).toBe(targetId);
		expect(await readCreatorIdForItem(secondItemId)).toBe(targetId);
		expect(await readCreatorRow(sourceId)).toBeUndefined();
	});

	it("adds the item counts exactly", async () => {
		const sourceId = await insertCreator({ userId: USER_A, name: "Old Name" });
		const targetId = await insertCreator({ userId: USER_A, name: "Survivor" });
		await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			creatorId: sourceId,
		});
		await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			creatorId: targetId,
		});

		await mergeCreators(sourceId, targetId, USER_A);

		expect(await readUsage(USER_A)).toEqual([
			{ name: "Survivor", itemCount: 2 },
		]);
	});

	it("reassigns a co-credit on the source to the target", async () => {
		const primaryCreatorId = await insertCreator({
			userId: USER_A,
			name: "Primary",
		});
		const sourceId = await insertCreator({ userId: USER_A, name: "Old Name" });
		const targetId = await insertCreator({ userId: USER_A, name: "Survivor" });
		const itemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			creatorId: primaryCreatorId,
		});
		await insertMediaItemCreator({
			mediaItemId: itemId,
			creatorId: primaryCreatorId,
			position: 0,
		});
		await insertMediaItemCreator({
			mediaItemId: itemId,
			creatorId: sourceId,
			position: 1,
		});

		await mergeCreators(sourceId, targetId, USER_A);

		expect(await readCreditedCreatorIds(itemId)).toEqual(
			expect.arrayContaining([primaryCreatorId, targetId]),
		);
		expect(await readCreditedCreatorIds(itemId)).not.toContain(sourceId);
	});

	it("drops the redundant co-credit when an item already credits both source and target", async () => {
		const sourceId = await insertCreator({ userId: USER_A, name: "Old Name" });
		const targetId = await insertCreator({ userId: USER_A, name: "Survivor" });
		const itemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			creatorId: targetId,
		});
		await insertMediaItemCreator({ mediaItemId: itemId, creatorId: sourceId });

		await mergeCreators(sourceId, targetId, USER_A);

		expect(await readCreditedCreatorIds(itemId)).toEqual([targetId]);
	});

	it("resyncs the target's item metadata to the target's name", async () => {
		const sourceId = await insertCreator({ userId: USER_A, name: "Old Name" });
		const targetId = await insertCreator({ userId: USER_A, name: "Survivor" });
		const sourceItemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			creatorId: sourceId,
			metadata: { author: "Old Name" },
		});
		const targetItemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			creatorId: targetId,
			metadata: { author: "Survivor" },
		});

		await mergeCreators(sourceId, targetId, USER_A);

		expect((await readItemMetadata(sourceItemId))?.author).toBe("Survivor");
		expect((await readItemMetadata(targetItemId))?.author).toBe("Survivor");
	});

	it("resolves the source creator's original name to the target afterward", async () => {
		const sourceId = await insertCreator({ userId: USER_A, name: "Old Name" });
		const targetId = await insertCreator({ userId: USER_A, name: "Survivor" });

		await mergeCreators(sourceId, targetId, USER_A);

		const resolvedId = await findOrCreateCreator("Old Name", USER_A, null);
		expect(resolvedId).toBe(targetId);
		const allRows = await testDb.select().from(creators);
		expect(allRows).toHaveLength(1);
	});

	it("keeps a chained merge's original name resolving to the final survivor", async () => {
		const creatorAId = await insertCreator({ userId: USER_A, name: "Name A" });
		const creatorBId = await insertCreator({ userId: USER_A, name: "Name B" });
		const creatorCId = await insertCreator({ userId: USER_A, name: "Name C" });

		await mergeCreators(creatorAId, creatorBId, USER_A);
		await mergeCreators(creatorBId, creatorCId, USER_A);

		expect(await findOrCreateCreator("Name A", USER_A, null)).toBe(creatorCId);
	});

	it("rewrites the old name inside the caller's saved view creator filters", async () => {
		const sourceId = await insertCreator({ userId: USER_A, name: "Old Name" });
		const targetId = await insertCreator({ userId: USER_A, name: "Survivor" });
		const viewId = await insertView({
			userId: USER_A,
			filters: { creators: ["Old Name"] },
		});

		await mergeCreators(sourceId, targetId, USER_A);

		expect(await readViewFilters(viewId)).toEqual({ creators: ["Survivor"] });
	});

	it("rejects merging a creator into itself", async () => {
		const creatorId = await insertCreator({ userId: USER_A, name: "Old Name" });

		await expect(mergeCreators(creatorId, creatorId, USER_A)).rejects.toThrow(
			"Cannot merge a creator into itself",
		);
	});

	it("rejects merging into a creator owned by another user and changes nothing", async () => {
		const sourceId = await insertCreator({ userId: USER_A, name: "Old Name" });
		const targetId = await insertCreator({ userId: USER_B, name: "Survivor" });

		await expect(mergeCreators(sourceId, targetId, USER_A)).rejects.toThrow(
			`Creator ${targetId} not found`,
		);

		expect(await readCreatorRow(sourceId)).toBeDefined();
	});
});
