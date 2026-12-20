import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("#/database/index", async () => {
	const { testDb } = await import("#/tests/integration/db");
	return { db: testDb };
});
vi.mock("#/features/screens/auth", () => ({ auth: {} }));

import { MediaItemType } from "#/lib/enums";
import {
	insertCreator,
	insertMediaItem,
	insertMediaItemCreator,
	truncateAll,
} from "#/tests/integration/helpers";
import { getCreatorsWithUsage } from "../creatorDetails.server";

const USER_A = "user-a";
const USER_B = "user-b";

beforeEach(() => truncateAll());

async function readUsage(userId: string) {
	const rows = await getCreatorsWithUsage(userId);
	return rows.map((row) => ({ name: row.name, itemCount: row.itemCount }));
}

describe("getCreatorsWithUsage", () => {
	it("returns the caller's creators with usage counts, ordered by sort name", async () => {
		const leckieId = await insertCreator({
			userId: USER_A,
			name: "Ann Leckie",
		});
		const sandersonId = await insertCreator({
			userId: USER_A,
			name: "Brandon Sanderson",
		});
		await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			creatorId: leckieId,
		});
		await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			creatorId: leckieId,
		});
		await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			creatorId: sandersonId,
		});

		expect(await readUsage(USER_A)).toEqual([
			{ name: "Ann Leckie", itemCount: 2 },
			{ name: "Brandon Sanderson", itemCount: 1 },
		]);
	});

	it("returns an unused creator with a count of zero", async () => {
		await insertCreator({ userId: USER_A, name: "Ann Leckie" });

		expect(await readUsage(USER_A)).toEqual([
			{ name: "Ann Leckie", itemCount: 0 },
		]);
	});

	it("excludes another user's creators", async () => {
		await insertCreator({ userId: USER_A, name: "Ann Leckie" });
		await insertCreator({ userId: USER_B, name: "Brandon Sanderson" });

		expect(await readUsage(USER_A)).toEqual([
			{ name: "Ann Leckie", itemCount: 0 },
		]);
	});

	it("does not count another user's items against a same-named creator", async () => {
		const ownCreatorId = await insertCreator({
			userId: USER_A,
			name: "Ann Leckie",
		});
		const otherCreatorId = await insertCreator({
			userId: USER_B,
			name: "Ann Leckie",
		});
		await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			creatorId: ownCreatorId,
		});
		await insertMediaItem({
			userId: USER_B,
			type: MediaItemType.BOOK,
			creatorId: otherCreatorId,
		});

		expect(await readUsage(USER_A)).toEqual([
			{ name: "Ann Leckie", itemCount: 1 },
		]);
	});

	it("counts an item the creator only co-credits, not primarily credits", async () => {
		const primaryCreatorId = await insertCreator({
			userId: USER_A,
			name: "John Fletcher",
		});
		const coCreatorId = await insertCreator({
			userId: USER_A,
			name: "William Shakespeare",
		});
		const itemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			creatorId: primaryCreatorId,
		});
		await insertMediaItemCreator({
			mediaItemId: itemId,
			creatorId: coCreatorId,
		});

		expect(await readUsage(USER_A)).toEqual([
			{ name: "John Fletcher", itemCount: 1 },
			{ name: "William Shakespeare", itemCount: 1 },
		]);
	});

	it("counts an item once even when the creator is both the primary and co-credit link", async () => {
		const creatorId = await insertCreator({
			userId: USER_A,
			name: "Ann Leckie",
		});
		const itemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			creatorId,
		});
		await insertMediaItemCreator({ mediaItemId: itemId, creatorId });

		expect(await readUsage(USER_A)).toEqual([
			{ name: "Ann Leckie", itemCount: 1 },
		]);
	});

	it("returns an empty list for a user with no creators", async () => {
		await insertCreator({ userId: USER_B, name: "Ann Leckie" });

		expect(await getCreatorsWithUsage(USER_A)).toEqual([]);
	});
});
