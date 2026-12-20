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
import { renameCreator } from "../creatorDetails.server";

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

describe("renameCreator", () => {
	it("renames the caller's creator", async () => {
		const creatorId = await insertCreator({ userId: USER_A, name: "Old Name" });

		expect(await renameCreator(creatorId, "New Name", USER_A)).toEqual({
			status: "ok",
		});
		expect((await readCreatorRow(creatorId))?.name).toBe("New Name");
	});

	it("trims surrounding whitespace from the new name", async () => {
		const creatorId = await insertCreator({ userId: USER_A, name: "Old Name" });

		expect(await renameCreator(creatorId, "  New Name  ", USER_A)).toEqual({
			status: "ok",
		});
		expect((await readCreatorRow(creatorId))?.name).toBe("New Name");
	});

	it("reports a name the caller already owns as a conflict", async () => {
		const oldId = await insertCreator({ userId: USER_A, name: "Old Name" });
		const otherId = await insertCreator({ userId: USER_A, name: "Other Name" });

		expect(await renameCreator(oldId, "Other Name", USER_A)).toEqual({
			status: "conflict",
		});

		expect((await readCreatorRow(oldId))?.name).toBe("Old Name");
		expect((await readCreatorRow(otherId))?.name).toBe("Other Name");
	});

	it("does not treat a creator's own current name as a conflict", async () => {
		const creatorId = await insertCreator({
			userId: USER_A,
			name: "Same Name",
		});

		expect(await renameCreator(creatorId, "Same Name", USER_A)).toEqual({
			status: "ok",
		});
	});

	it("rejects a creator owned by another user and changes nothing", async () => {
		const creatorId = await insertCreator({ userId: USER_B, name: "Old Name" });

		await expect(renameCreator(creatorId, "New Name", USER_A)).rejects.toThrow(
			`Creator ${creatorId} not found`,
		);

		expect((await readCreatorRow(creatorId))?.name).toBe("Old Name");
	});

	it("rejects a whitespace-only name and changes nothing", async () => {
		const creatorId = await insertCreator({ userId: USER_A, name: "Old Name" });

		await expect(renameCreator(creatorId, "   ", USER_A)).rejects.toThrow(
			"Taxonomy name cannot be empty",
		);

		expect((await readCreatorRow(creatorId))?.name).toBe("Old Name");
	});

	it("rewrites the author key on the caller's linked books", async () => {
		const creatorId = await insertCreator({ userId: USER_A, name: "Old Name" });
		const itemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			creatorId,
			metadata: { author: "Old Name" },
		});

		await renameCreator(creatorId, "New Name", USER_A);

		expect((await readItemMetadata(itemId))?.author).toBe("New Name");
	});

	it("rewrites the old name inside the caller's saved view creator filters", async () => {
		const creatorId = await insertCreator({ userId: USER_A, name: "Old Name" });
		await insertCreator({ userId: USER_A, name: "Other Creator" });
		const viewId = await insertView({
			userId: USER_A,
			filters: { creators: ["Old Name", "Other Creator"] },
		});

		await renameCreator(creatorId, "New Name", USER_A);

		expect(await readViewFilters(viewId)).toEqual({
			creators: ["New Name", "Other Creator"],
		});
	});

	it("leaves a saved tag filter of the same name untouched", async () => {
		const creatorId = await insertCreator({ userId: USER_A, name: "Old Name" });
		await insertTag({ userId: USER_A, name: "Old Name" });
		const viewId = await insertView({
			userId: USER_A,
			filters: { tags: ["Old Name"], creators: ["Old Name"] },
		});

		await renameCreator(creatorId, "New Name", USER_A);

		expect(await readViewFilters(viewId)).toEqual({
			tags: ["Old Name"],
			creators: ["New Name"],
		});
	});
});
