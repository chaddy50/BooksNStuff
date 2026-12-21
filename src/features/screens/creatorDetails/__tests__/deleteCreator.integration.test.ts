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
	mediaItems,
	views,
} from "#/database/schema";
import { MediaItemType } from "#/lib/enums";
import { testDb } from "#/tests/integration/db";
import {
	insertCreator,
	insertMediaItem,
	insertTag,
	insertView,
	truncateAll,
} from "#/tests/integration/helpers";
import { deleteCreator } from "../creatorDetails.server";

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

async function readViewFilters(viewId: number): Promise<FilterAndSortOptions> {
	const [row] = await testDb
		.select({ filters: views.filters })
		.from(views)
		.where(eq(views.id, viewId));

	if (!row) throw new Error(`View ${viewId} not found`);
	return row.filters;
}

describe("deleteCreator", () => {
	it("deletes the caller's creator row", async () => {
		const creatorId = await insertCreator({ userId: USER_A, name: "Old Name" });

		await deleteCreator(creatorId, USER_A);

		expect(await readCreatorRow(creatorId)).toBeUndefined();
	});

	it("nulls the creator on every referencing item while the items survive", async () => {
		const creatorId = await insertCreator({ userId: USER_A, name: "Old Name" });
		const itemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			creatorId,
		});

		await deleteCreator(creatorId, USER_A);

		expect(await readCreatorIdForItem(itemId)).toBeNull();
	});

	it("rejects a creator owned by another user and changes nothing", async () => {
		const creatorId = await insertCreator({ userId: USER_B, name: "Old Name" });

		await expect(deleteCreator(creatorId, USER_A)).rejects.toThrow(
			`Creator ${creatorId} not found`,
		);

		expect((await readCreatorRow(creatorId))?.name).toBe("Old Name");
	});

	it("strips the name from the caller's saved view creator filters", async () => {
		const creatorId = await insertCreator({ userId: USER_A, name: "Old Name" });
		await insertCreator({ userId: USER_A, name: "Other Creator" });
		const viewId = await insertView({
			userId: USER_A,
			filters: { creators: ["Old Name", "Other Creator"] },
		});

		await deleteCreator(creatorId, USER_A);

		expect(await readViewFilters(viewId)).toEqual({
			creators: ["Other Creator"],
		});
	});

	it("removes the creators key entirely when the deleted creator was the only one", async () => {
		const creatorId = await insertCreator({ userId: USER_A, name: "Old Name" });
		const viewId = await insertView({
			userId: USER_A,
			filters: { creators: ["Old Name"] },
		});

		await deleteCreator(creatorId, USER_A);

		expect(await readViewFilters(viewId)).toEqual({});
	});

	it("leaves a saved tag filter of the same name untouched", async () => {
		const creatorId = await insertCreator({ userId: USER_A, name: "Old Name" });
		await insertTag({ userId: USER_A, name: "Old Name" });
		const viewId = await insertView({
			userId: USER_A,
			filters: { tags: ["Old Name"], creators: ["Old Name"] },
		});

		await deleteCreator(creatorId, USER_A);

		expect(await readViewFilters(viewId)).toEqual({ tags: ["Old Name"] });
	});
});
