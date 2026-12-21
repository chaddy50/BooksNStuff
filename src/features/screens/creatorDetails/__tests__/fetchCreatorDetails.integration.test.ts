import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("#/database/index", async () => {
	const { testDb } = await import("#/tests/integration/db");
	return { db: testDb };
});
vi.mock("#/features/screens/auth", () => ({ auth: {} }));

import { MediaItemStatus, MediaItemType } from "#/lib/enums";
import {
	insertCreator,
	insertCreatorAlias,
	insertInstance,
	insertMediaItem,
	insertMediaItemCreator,
	truncateAll,
} from "#/tests/integration/helpers";
import { fetchCreatorDetails } from "../creatorDetails.server";

const USER_A = "user-a";
const USER_B = "user-b";

beforeEach(() => truncateAll());

describe("fetchCreatorDetails", () => {
	it("returns the creator's own items with their descriptive data", async () => {
		const creatorId = await insertCreator({ userId: USER_A, name: "Author" });
		await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			title: "Dune",
			coverImageUrl: "http://example.test/a.jpg",
			creatorId,
		});

		const details = await fetchCreatorDetails(creatorId, USER_A);

		expect(details.name).toBe("Author");
		expect(details.items).toHaveLength(1);
		expect(details.items[0]).toMatchObject({
			title: "Dune",
			coverImageUrl: "http://example.test/a.jpg",
		});
	});

	it("excludes another user's items", async () => {
		const creatorId = await insertCreator({ userId: USER_A, name: "Author" });
		const otherCreatorId = await insertCreator({
			userId: USER_B,
			name: "Author",
		});
		await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			title: "Mine",
			creatorId,
		});
		await insertMediaItem({
			userId: USER_B,
			type: MediaItemType.BOOK,
			title: "Theirs",
			creatorId: otherCreatorId,
		});

		const details = await fetchCreatorDetails(creatorId, USER_A);

		expect(details.items.map((item) => item.title)).toEqual(["Mine"]);
	});

	it("includes stats computed from the creator's items and a derived role", async () => {
		const creatorId = await insertCreator({ userId: USER_A, name: "Author" });
		const completedId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			status: MediaItemStatus.COMPLETED,
			creatorId,
		});
		await insertInstance({
			mediaItemId: completedId,
			completedAt: "2024-01-01",
			rating: "4",
		});
		await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			status: MediaItemStatus.BACKLOG,
			creatorId,
		});

		const details = await fetchCreatorDetails(creatorId, USER_A);

		expect(details.stats).toEqual({
			totalCount: 2,
			completedCount: 1,
			averageRating: 4,
		});
		expect(details.role).toBe("author");
	});

	it("returns zero stats and a null role for a creator with no items", async () => {
		const creatorId = await insertCreator({ userId: USER_A, name: "Author" });

		const details = await fetchCreatorDetails(creatorId, USER_A);

		expect(details.stats).toEqual({
			totalCount: 0,
			completedCount: 0,
			averageRating: null,
		});
		expect(details.role).toBeNull();
	});

	it("includes an item where this creator is a co-author rather than the primary", async () => {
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
			title: "The Two Noble Kinsmen",
			creatorId: primaryCreatorId,
		});
		await insertMediaItemCreator({
			mediaItemId: itemId,
			creatorId: primaryCreatorId,
		});
		await insertMediaItemCreator({
			mediaItemId: itemId,
			creatorId: coCreatorId,
			position: 1,
		});

		const details = await fetchCreatorDetails(coCreatorId, USER_A);

		expect(details.items.map((item) => item.title)).toEqual([
			"The Two Noble Kinsmen",
		]);
	});

	it("does not duplicate an item where this creator is both primary and linked in the join table", async () => {
		const creatorId = await insertCreator({ userId: USER_A, name: "Author" });
		const itemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			creatorId,
		});
		await insertMediaItemCreator({ mediaItemId: itemId, creatorId });

		const details = await fetchCreatorDetails(creatorId, USER_A);

		expect(details.items).toHaveLength(1);
	});

	it("returns an empty alias list for a creator with no aliases", async () => {
		const creatorId = await insertCreator({ userId: USER_A, name: "Author" });

		const details = await fetchCreatorDetails(creatorId, USER_A);

		expect(details.aliases).toEqual([]);
	});

	it("returns every alias recorded for the creator, alphabetically", async () => {
		const creatorId = await insertCreator({
			userId: USER_A,
			name: "Lucy Maud Montgomery",
		});
		await insertCreatorAlias({
			userId: USER_A,
			creatorId,
			alias: "L. M. Montgomery",
		});
		await insertCreatorAlias({
			userId: USER_A,
			creatorId,
			alias: "Lucy Maud Montgomery Macdonald",
		});

		const details = await fetchCreatorDetails(creatorId, USER_A);

		expect(details.aliases).toEqual([
			"L. M. Montgomery",
			"Lucy Maud Montgomery Macdonald",
		]);
	});

	it("includes aliases even when the creator has no items", async () => {
		const creatorId = await insertCreator({ userId: USER_A, name: "Author" });
		await insertCreatorAlias({
			userId: USER_A,
			creatorId,
			alias: "Old Name",
		});

		const details = await fetchCreatorDetails(creatorId, USER_A);

		expect(details.items).toEqual([]);
		expect(details.aliases).toEqual(["Old Name"]);
	});
});
