import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("#/database/index", async () => {
	const { testDb } = await import("#/tests/integration/db");
	return { db: testDb };
});

import { MediaItemType } from "#/lib/enums";
import {
	insertCreator,
	insertMediaItem,
	insertMediaItemCreator,
	truncateAll,
} from "#/tests/integration/helpers";
import {
	getMediaItemCreators,
	syncMediaItemCreators,
} from "../mediaItemCreatorsQuery.server";

const USER = "test-user";

beforeEach(() => truncateAll());

describe("syncMediaItemCreators / getMediaItemCreators", () => {
	it("links every given creator to the item, in order", async () => {
		const itemId = await insertMediaItem({
			userId: USER,
			type: MediaItemType.BOOK,
		});
		const creatorA = await insertCreator({
			userId: USER,
			name: "John Fletcher",
		});
		const creatorB = await insertCreator({
			userId: USER,
			name: "William Shakespeare",
		});

		await syncMediaItemCreators(itemId, [creatorA, creatorB]);

		expect(await getMediaItemCreators(itemId)).toEqual([
			{ id: creatorA, name: "John Fletcher" },
			{ id: creatorB, name: "William Shakespeare" },
		]);
	});

	it("replaces previously-linked creators rather than merging with them", async () => {
		const itemId = await insertMediaItem({
			userId: USER,
			type: MediaItemType.BOOK,
		});
		const creatorA = await insertCreator({
			userId: USER,
			name: "John Fletcher",
		});
		const creatorB = await insertCreator({
			userId: USER,
			name: "William Shakespeare",
		});
		const creatorC = await insertCreator({
			userId: USER,
			name: "Brandon Sanderson",
		});
		await insertMediaItemCreator({ mediaItemId: itemId, creatorId: creatorA });
		await insertMediaItemCreator({
			mediaItemId: itemId,
			creatorId: creatorB,
			position: 1,
		});

		await syncMediaItemCreators(itemId, [creatorC]);

		expect(await getMediaItemCreators(itemId)).toEqual([
			{ id: creatorC, name: "Brandon Sanderson" },
		]);
	});

	it("leaves the item with no linked creators when given an empty list", async () => {
		const itemId = await insertMediaItem({
			userId: USER,
			type: MediaItemType.BOOK,
		});
		const creatorA = await insertCreator({
			userId: USER,
			name: "John Fletcher",
		});
		await insertMediaItemCreator({ mediaItemId: itemId, creatorId: creatorA });

		await syncMediaItemCreators(itemId, []);

		expect(await getMediaItemCreators(itemId)).toEqual([]);
	});
});
