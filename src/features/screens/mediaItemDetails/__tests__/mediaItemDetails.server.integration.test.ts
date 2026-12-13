import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("#/database/index", async () => {
	const { testDb } = await import("#/tests/integration/db");
	return { db: testDb };
});
vi.mock("#/features/screens/auth", () => ({ auth: {} }));
vi.mock("#/features/screens/auth/session", () => ({
	getLoggedInUser: vi.fn(),
	getRequiredUser: vi.fn(),
}));

import { eq } from "drizzle-orm";
import {
	mediaItemInstances,
	mediaItemProgressUpdates,
	mediaItems,
	series,
} from "#/database/schema";
import { MediaItemStatus, MediaItemType } from "#/lib/enums";
import { getMediaItemCreators } from "#/lib/queries/mediaItemCreatorsQuery.server";
import { testDb } from "#/tests/integration/db";
import {
	insertCreator,
	insertInstance,
	insertMediaItem,
	insertMediaItemCreator,
	insertResourceLink,
	insertSeries,
	truncateAll,
} from "#/tests/integration/helpers";
import {
	deleteInstanceForUser,
	getMediaItemDetailsForUser,
	removeFromLibrary,
	saveInstanceForUser,
	updateInstanceProgressForUser,
	updateMediaItemCreator,
	updateMediaItemMetadata,
	updateMediaItemSeries,
	updateMediaItemStatusForUser,
} from "../mediaItemDetails.server";

const USER_A = "user-a";
const USER_B = "user-b";

/** The same external item, held independently by both users. */
const SHARED_EXTERNAL = {
	externalId: "tmdb-438631",
	externalSource: "tmdb",
} as const;

beforeEach(() => truncateAll());

async function seedBothUsersOwnSameItem(type = MediaItemType.MOVIE) {
	const itemA = await insertMediaItem({
		userId: USER_A,
		type,
		title: "Dune",
		description: "A description",
		coverImageUrl: "http://example.test/a.jpg",
		metadata: { director: "Denis Villeneuve" },
		...SHARED_EXTERNAL,
	});
	const itemB = await insertMediaItem({
		userId: USER_B,
		type,
		title: "Dune",
		description: "A description",
		coverImageUrl: "http://example.test/a.jpg",
		metadata: { director: "Denis Villeneuve" },
		...SHARED_EXTERNAL,
	});
	return { itemA, itemB };
}

async function readItem(id: number) {
	const [row] = await testDb
		.select()
		.from(mediaItems)
		.where(eq(mediaItems.id, id));
	return row;
}

describe("updateMediaItemMetadata", () => {
	it("writes all five editable fields onto the caller's item", async () => {
		const { itemA } = await seedBothUsersOwnSameItem();

		await updateMediaItemMetadata(
			{
				mediaItemId: itemA,
				title: "Dune: Part One",
				description: "New description",
				coverImageUrl: "http://example.test/new.jpg",
				releaseDate: "2021-10-22",
				metadata: { director: "DV", runtime: 155 },
			},
			USER_A,
		);

		const row = await readItem(itemA);
		expect(row?.title).toBe("Dune: Part One");
		expect(row?.description).toBe("New description");
		expect(row?.coverImageUrl).toBe("http://example.test/new.jpg");
		expect(row?.releaseDate).toBe("2021-10-22");
		expect(row?.metadata).toEqual({ director: "DV", runtime: 155 });
	});

	// The bug this whole change exists to kill.
	it("leaves the other user's copy of the same external item untouched", async () => {
		const { itemA, itemB } = await seedBothUsersOwnSameItem();
		const before = await readItem(itemB);

		await updateMediaItemMetadata(
			{
				mediaItemId: itemA,
				title: "A's custom title",
				coverImageUrl: "http://example.test/a-custom.jpg",
				metadata: { director: "A's correction" },
			},
			USER_A,
		);

		expect(await readItem(itemB)).toEqual(before);
	});

	// Closes the hole where the handler never resolved the caller at all.
	it("mutates zero rows for a mediaItemId the caller does not own", async () => {
		const { itemB } = await seedBothUsersOwnSameItem();
		const before = await readItem(itemB);

		await updateMediaItemMetadata(
			{ mediaItemId: itemB, title: "Stolen", metadata: {} },
			USER_A,
		);

		expect(await readItem(itemB)).toEqual(before);
	});

	it("mutates nothing for a mediaItemId that does not exist", async () => {
		const { itemA } = await seedBothUsersOwnSameItem();
		const before = await readItem(itemA);

		await expect(
			updateMediaItemMetadata(
				{ mediaItemId: 999_999, title: "Ghost", metadata: {} },
				USER_A,
			),
		).resolves.toBeUndefined();

		expect(await readItem(itemA)).toEqual(before);
	});

	it("nulls optional fields passed as empty strings", async () => {
		const { itemA } = await seedBothUsersOwnSameItem();

		await updateMediaItemMetadata(
			{
				mediaItemId: itemA,
				title: "Dune",
				description: "",
				coverImageUrl: "",
				releaseDate: "",
				metadata: {},
			},
			USER_A,
		);

		const row = await readItem(itemA);
		expect(row?.description).toBeNull();
		expect(row?.coverImageUrl).toBeNull();
		expect(row?.releaseDate).toBeNull();
	});

	it("recomputes the generated sortTitle after a title change", async () => {
		const { itemA } = await seedBothUsersOwnSameItem();

		await updateMediaItemMetadata(
			{ mediaItemId: itemA, title: "The Hobbit", metadata: {} },
			USER_A,
		);

		expect((await readItem(itemA))?.sortTitle).toBe("Hobbit");
	});
});

describe("updateMediaItemSeries", () => {
	it("sets the JSONB series key on the caller's item only", async () => {
		const { itemA, itemB } = await seedBothUsersOwnSameItem();
		const beforeB = await readItem(itemB);
		const seriesId = await insertSeries({
			userId: USER_A,
			name: "The Dune Saga",
			type: MediaItemType.MOVIE,
		});

		await updateMediaItemSeries(
			{ mediaItemId: itemA, type: MediaItemType.MOVIE, seriesId },
			USER_A,
		);

		const rowA = await readItem(itemA);
		expect(rowA?.seriesId).toBe(seriesId);
		expect((rowA?.metadata as Record<string, unknown>).series).toBe(
			"The Dune Saga",
		);
		expect(await readItem(itemB)).toEqual(beforeB);
	});

	it("removes the JSONB series key when seriesId is null", async () => {
		const itemA = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.MOVIE,
			metadata: { director: "DV", series: "The Dune Saga" },
		});

		await updateMediaItemSeries(
			{ mediaItemId: itemA, type: MediaItemType.MOVIE, seriesId: null },
			USER_A,
		);

		const metadata = (await readItem(itemA))?.metadata as Record<
			string,
			unknown
		>;
		expect(metadata).not.toHaveProperty("series");
		expect(metadata.director).toBe("DV");
	});

	it("recomputes seriesSortName from the new series name", async () => {
		const itemA = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.TV_SHOW,
			metadata: {},
		});
		const seriesId = await insertSeries({
			userId: USER_A,
			name: "The Expanse",
			type: MediaItemType.TV_SHOW,
		});

		await updateMediaItemSeries(
			{ mediaItemId: itemA, type: MediaItemType.TV_SHOW, seriesId },
			USER_A,
		);

		expect((await readItem(itemA))?.seriesSortName).toBe("Expanse");
	});

	it("rejects a mediaItemId owned by another user", async () => {
		const { itemB } = await seedBothUsersOwnSameItem();
		const before = await readItem(itemB);
		const seriesId = await insertSeries({
			userId: USER_A,
			name: "A's series",
			type: MediaItemType.MOVIE,
		});

		await expect(
			updateMediaItemSeries(
				{ mediaItemId: itemB, type: MediaItemType.MOVIE, seriesId },
				USER_A,
			),
		).rejects.toThrow("Unauthorized");

		expect(await readItem(itemB)).toEqual(before);
	});

	it("rejects a seriesId owned by another user", async () => {
		const itemA = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.MOVIE,
			metadata: {},
		});
		const before = await readItem(itemA);
		const othersSeriesId = await insertSeries({
			userId: USER_B,
			name: "B's series",
			type: MediaItemType.MOVIE,
		});

		await expect(
			updateMediaItemSeries(
				{
					mediaItemId: itemA,
					type: MediaItemType.MOVIE,
					seriesId: othersSeriesId,
				},
				USER_A,
			),
		).rejects.toThrow("Series not found");

		expect(await readItem(itemA)).toEqual(before);
	});

	it("does not auto-complete the old series when its last active item moves out", async () => {
		const oldSeriesId = await insertSeries({
			userId: USER_A,
			name: "In Progress Trilogy",
			type: MediaItemType.MOVIE,
			status: MediaItemStatus.IN_PROGRESS,
		});
		const movingItemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.MOVIE,
			seriesId: oldSeriesId,
			status: MediaItemStatus.IN_PROGRESS,
		});
		await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.MOVIE,
			seriesId: oldSeriesId,
			status: MediaItemStatus.COMPLETED,
		});

		await updateMediaItemSeries(
			{ mediaItemId: movingItemId, type: MediaItemType.MOVIE, seriesId: null },
			USER_A,
		);

		const [oldSeriesRow] = await testDb
			.select({ status: series.status })
			.from(series)
			.where(eq(series.id, oldSeriesId));
		expect(oldSeriesRow?.status).toBe(MediaItemStatus.IN_PROGRESS);
	});

	it("leaves an On Hold series On Hold when its only On Hold item moves out, leaving done+backlog items", async () => {
		const oldSeriesId = await insertSeries({
			userId: USER_A,
			name: "Paused Trilogy",
			type: MediaItemType.BOOK,
			status: MediaItemStatus.ON_HOLD,
		});
		const movingItemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			seriesId: oldSeriesId,
			status: MediaItemStatus.ON_HOLD,
		});
		await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			seriesId: oldSeriesId,
			status: MediaItemStatus.COMPLETED,
		});
		await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			seriesId: oldSeriesId,
			status: MediaItemStatus.BACKLOG,
		});

		await updateMediaItemSeries(
			{ mediaItemId: movingItemId, type: MediaItemType.BOOK, seriesId: null },
			USER_A,
		);

		const [oldSeriesRow] = await testDb
			.select({ status: series.status })
			.from(series)
			.where(eq(series.id, oldSeriesId));
		expect(oldSeriesRow?.status).toBe(MediaItemStatus.ON_HOLD);
	});

	it("leaves an On Hold series On Hold when a new not-yet-started item joins it", async () => {
		const seriesId = await insertSeries({
			userId: USER_A,
			name: "Paused Trilogy",
			type: MediaItemType.BOOK,
			status: MediaItemStatus.ON_HOLD,
		});
		await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			seriesId,
			status: MediaItemStatus.COMPLETED,
		});
		const newItemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			status: MediaItemStatus.BACKLOG,
		});

		await updateMediaItemSeries(
			{ mediaItemId: newItemId, type: MediaItemType.BOOK, seriesId },
			USER_A,
		);

		const [seriesRow] = await testDb
			.select({ status: series.status })
			.from(series)
			.where(eq(series.id, seriesId));
		expect(seriesRow?.status).toBe(MediaItemStatus.ON_HOLD);
	});
});

describe("updateMediaItemCreator", () => {
	const CREATOR_KEY_BY_TYPE = [
		[MediaItemType.BOOK, "author"],
		[MediaItemType.MOVIE, "director"],
		[MediaItemType.TV_SHOW, "creator"],
		[MediaItemType.PODCAST, "creator"],
		[MediaItemType.VIDEO_GAME, "developer"],
	] as const;

	it.each(CREATOR_KEY_BY_TYPE)(
		"writes the %s creator name into the '%s' JSONB key",
		async (type, expectedKey) => {
			const itemId = await insertMediaItem({
				userId: USER_A,
				type,
				metadata: {},
			});
			const creatorId = await insertCreator({
				userId: USER_A,
				name: "Jane Doe",
			});

			await updateMediaItemCreator(
				{
					mediaItemId: itemId,
					type,
					creators: [{ mode: "existing", creatorId }],
				},
				USER_A,
			);

			const metadata = (await readItem(itemId))?.metadata as Record<
				string,
				unknown
			>;
			expect(metadata[expectedKey]).toBe("Jane Doe");
		},
	);

	it("joins every creator's name into the metadata key, in order", async () => {
		const itemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			metadata: {},
		});
		const fletcher = await insertCreator({
			userId: USER_A,
			name: "John Fletcher",
		});
		const shakespeare = await insertCreator({
			userId: USER_A,
			name: "William Shakespeare",
		});

		await updateMediaItemCreator(
			{
				mediaItemId: itemId,
				type: MediaItemType.BOOK,
				creators: [
					{ mode: "existing", creatorId: fletcher },
					{ mode: "existing", creatorId: shakespeare },
				],
			},
			USER_A,
		);

		const metadata = (await readItem(itemId))?.metadata as Record<
			string,
			unknown
		>;
		expect(metadata.author).toBe("John Fletcher, William Shakespeare");
	});

	it("leaves the other user's identical item untouched", async () => {
		const { itemA, itemB } = await seedBothUsersOwnSameItem();
		const beforeB = await readItem(itemB);
		const creatorId = await insertCreator({
			userId: USER_A,
			name: "Denis Villeneuve",
		});

		await updateMediaItemCreator(
			{
				mediaItemId: itemA,
				type: MediaItemType.MOVIE,
				creators: [{ mode: "existing", creatorId }],
			},
			USER_A,
		);

		expect(await readItem(itemB)).toEqual(beforeB);
	});

	it("removes the type's creator key when the creator list is empty, keeping siblings", async () => {
		const itemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.MOVIE,
			metadata: { director: "DV", runtime: 155 },
		});

		await updateMediaItemCreator(
			{ mediaItemId: itemId, type: MediaItemType.MOVIE, creators: [] },
			USER_A,
		);

		const metadata = (await readItem(itemId))?.metadata as Record<
			string,
			unknown
		>;
		expect(metadata).not.toHaveProperty("director");
		expect(metadata.runtime).toBe(155);
	});

	it("rejects a mediaItemId owned by another user", async () => {
		const { itemB } = await seedBothUsersOwnSameItem();
		const before = await readItem(itemB);
		const creatorId = await insertCreator({ userId: USER_A, name: "Someone" });

		await expect(
			updateMediaItemCreator(
				{
					mediaItemId: itemB,
					type: MediaItemType.MOVIE,
					creators: [{ mode: "existing", creatorId }],
				},
				USER_A,
			),
		).rejects.toThrow("Unauthorized");

		expect(await readItem(itemB)).toEqual(before);
	});

	it("rejects a creatorId owned by another user", async () => {
		const itemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.MOVIE,
			metadata: {},
		});
		const before = await readItem(itemId);
		const othersCreatorId = await insertCreator({
			userId: USER_B,
			name: "Someone Else",
		});

		await expect(
			updateMediaItemCreator(
				{
					mediaItemId: itemId,
					type: MediaItemType.MOVIE,
					creators: [{ mode: "existing", creatorId: othersCreatorId }],
				},
				USER_A,
			),
		).rejects.toThrow("Creator not found");

		expect(await readItem(itemId)).toEqual(before);
	});

	it("creates a new creator for a 'new' entry before linking it", async () => {
		const itemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			metadata: {},
		});

		await updateMediaItemCreator(
			{
				mediaItemId: itemId,
				type: MediaItemType.BOOK,
				creators: [{ mode: "new", name: "Brandon Sanderson" }],
			},
			USER_A,
		);

		const linkedCreators = await getMediaItemCreators(itemId);
		expect(linkedCreators.map((c) => c.name)).toEqual(["Brandon Sanderson"]);
	});

	it("replaces every previously-linked creator with the single newly-selected one", async () => {
		const itemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			metadata: {},
		});
		const fletcher = await insertCreator({
			userId: USER_A,
			name: "John Fletcher",
		});
		const shakespeare = await insertCreator({
			userId: USER_A,
			name: "William Shakespeare",
		});
		await insertMediaItemCreator({ mediaItemId: itemId, creatorId: fletcher });
		await insertMediaItemCreator({
			mediaItemId: itemId,
			creatorId: shakespeare,
			position: 1,
		});
		const newCreatorId = await insertCreator({
			userId: USER_A,
			name: "Brandon Sanderson",
		});

		await updateMediaItemCreator(
			{
				mediaItemId: itemId,
				type: MediaItemType.BOOK,
				creators: [{ mode: "existing", creatorId: newCreatorId }],
			},
			USER_A,
		);

		expect(await getMediaItemCreators(itemId)).toEqual([
			{ id: newCreatorId, name: "Brandon Sanderson" },
		]);
	});

	it("leaves no linked creators when the creator list is cleared", async () => {
		const itemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			metadata: { author: "Jane Doe" },
		});
		const creatorId = await insertCreator({ userId: USER_A, name: "Jane Doe" });
		await insertMediaItemCreator({ mediaItemId: itemId, creatorId });

		await updateMediaItemCreator(
			{ mediaItemId: itemId, type: MediaItemType.BOOK, creators: [] },
			USER_A,
		);

		expect(await getMediaItemCreators(itemId)).toEqual([]);
	});
});

describe("removeFromLibrary", () => {
	it("deletes only the caller's item and cascades its instances", async () => {
		const { itemA, itemB } = await seedBothUsersOwnSameItem();
		await insertInstance({ mediaItemId: itemA, completedAt: "2024-01-01" });
		await insertInstance({ mediaItemId: itemB, completedAt: "2024-02-01" });

		await removeFromLibrary(itemA, USER_A);

		expect(await readItem(itemA)).toBeUndefined();
		expect(await readItem(itemB)).toBeDefined();

		const instancesA = await testDb
			.select()
			.from(mediaItemInstances)
			.where(eq(mediaItemInstances.mediaItemId, itemA));
		const instancesB = await testDb
			.select()
			.from(mediaItemInstances)
			.where(eq(mediaItemInstances.mediaItemId, itemB));
		expect(instancesA).toHaveLength(0);
		expect(instancesB).toHaveLength(1);
	});

	// The orphan-metadata cleanup that used to reach across users is gone.
	it("cannot delete another user's data", async () => {
		const { itemA, itemB } = await seedBothUsersOwnSameItem();
		const beforeB = await readItem(itemB);

		await removeFromLibrary(itemA, USER_A);

		expect(await readItem(itemB)).toEqual(beforeB);
	});

	it("deletes a now-empty series but keeps one that still has items", async () => {
		const emptySeriesId = await insertSeries({
			userId: USER_A,
			name: "Solo",
			type: MediaItemType.MOVIE,
		});
		const sharedSeriesId = await insertSeries({
			userId: USER_A,
			name: "Trilogy",
			type: MediaItemType.MOVIE,
		});
		const onlyItem = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.MOVIE,
			seriesId: emptySeriesId,
		});
		const firstOfTwo = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.MOVIE,
			seriesId: sharedSeriesId,
		});
		await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.MOVIE,
			seriesId: sharedSeriesId,
		});

		await removeFromLibrary(onlyItem, USER_A);
		await removeFromLibrary(firstOfTwo, USER_A);

		const remaining = await testDb.select().from(series);
		expect(remaining.map((row) => row.id)).toEqual([sharedSeriesId]);
	});

	it("is a no-op for an unowned mediaItemId", async () => {
		const { itemB } = await seedBothUsersOwnSameItem();

		await removeFromLibrary(itemB, USER_A);

		expect(await readItem(itemB)).toBeDefined();
	});

	it("does not auto-complete the series when removing its last active item", async () => {
		const seriesId = await insertSeries({
			userId: USER_A,
			name: "In Progress Trilogy",
			type: MediaItemType.BOOK,
			status: MediaItemStatus.IN_PROGRESS,
		});
		const inProgressItemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			seriesId,
			status: MediaItemStatus.IN_PROGRESS,
		});
		await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			seriesId,
			status: MediaItemStatus.COMPLETED,
		});

		await removeFromLibrary(inProgressItemId, USER_A);

		const [seriesRow] = await testDb
			.select({ status: series.status })
			.from(series)
			.where(eq(series.id, seriesId));
		expect(seriesRow?.status).toBe(MediaItemStatus.IN_PROGRESS);
	});
});

describe("saveInstanceForUser / getMediaItemDetailsForUser progress", () => {
	it("round-trips a saved progressPercent onto the instance", async () => {
		const itemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
		});
		const instanceId = await insertInstance({
			mediaItemId: itemId,
			startedAt: "2024-01-01",
		});

		await saveInstanceForUser(
			{ mediaItemId: itemId, instanceId, progressPercent: "42" },
			USER_A,
		);

		const details = await getMediaItemDetailsForUser(itemId, USER_A);
		expect(details.instances[0].progressPercent).toBe(42);
	});

	it("round-trips a fractional progressPercent without losing precision", async () => {
		const itemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
		});
		const instanceId = await insertInstance({
			mediaItemId: itemId,
			startedAt: "2024-01-01",
		});

		await saveInstanceForUser(
			{ mediaItemId: itemId, instanceId, progressPercent: "41.6667" },
			USER_A,
		);

		const details = await getMediaItemDetailsForUser(itemId, USER_A);
		expect(details.instances[0].progressPercent).toBe(41.6667);
	});

	it("clears progressPercent back to null when omitted on a later save", async () => {
		const itemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
		});
		const instanceId = await insertInstance({
			mediaItemId: itemId,
			startedAt: "2024-01-01",
			progressPercent: "42",
		});

		await saveInstanceForUser({ mediaItemId: itemId, instanceId }, USER_A);

		const details = await getMediaItemDetailsForUser(itemId, USER_A);
		expect(details.instances[0].progressPercent).toBeNull();
	});

	it("forces progressPercent to 100 when completedAt is saved, overriding the input value", async () => {
		const itemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
		});
		const instanceId = await insertInstance({
			mediaItemId: itemId,
			startedAt: "2024-01-01",
		});

		await saveInstanceForUser(
			{
				mediaItemId: itemId,
				instanceId,
				completedAt: "2024-01-15",
				progressPercent: "42",
			},
			USER_A,
		);

		const details = await getMediaItemDetailsForUser(itemId, USER_A);
		expect(details.instances[0].progressPercent).toBe(100);
	});

	it("keeps the given progressPercent when completedAt is not set", async () => {
		const itemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
		});
		const instanceId = await insertInstance({
			mediaItemId: itemId,
			startedAt: "2024-01-01",
		});

		await saveInstanceForUser(
			{ mediaItemId: itemId, instanceId, progressPercent: "42" },
			USER_A,
		);

		const details = await getMediaItemDetailsForUser(itemId, USER_A);
		expect(details.instances[0].progressPercent).toBe(42);
	});

	it("keeps the given progressPercent when completedAt is cleared back to empty", async () => {
		const itemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
		});
		const instanceId = await insertInstance({
			mediaItemId: itemId,
			startedAt: "2024-01-01",
			completedAt: "2024-01-15",
		});

		await saveInstanceForUser(
			{
				mediaItemId: itemId,
				instanceId,
				completedAt: "",
				progressPercent: "42",
			},
			USER_A,
		);

		const details = await getMediaItemDetailsForUser(itemId, USER_A);
		expect(details.instances[0].progressPercent).toBe(42);
	});

	it("does not update an instance belonging to another user's item", async () => {
		const { itemB } = await seedBothUsersOwnSameItem();
		const instanceId = await insertInstance({
			mediaItemId: itemB,
			startedAt: "2024-01-01",
		});

		await expect(
			saveInstanceForUser(
				{ mediaItemId: itemB, instanceId, progressPercent: "90" },
				USER_A,
			),
		).rejects.toThrow("Media item not found");

		const details = await getMediaItemDetailsForUser(itemB, USER_B);
		expect(details.instances[0].progressPercent).toBeNull();
	});

	it("rejects an instanceId that belongs to a different media item", async () => {
		const itemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
		});
		const otherItemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
		});
		const instanceOnOtherItem = await insertInstance({
			mediaItemId: otherItemId,
			startedAt: "2024-01-01",
		});

		await expect(
			saveInstanceForUser(
				{
					mediaItemId: itemId,
					instanceId: instanceOnOtherItem,
					progressPercent: "90",
				},
				USER_A,
			),
		).rejects.toThrow("Instance not found");

		const rows = await testDb
			.select()
			.from(mediaItemProgressUpdates)
			.where(
				eq(mediaItemProgressUpdates.mediaItemInstanceId, instanceOnOtherItem),
			);
		expect(rows).toHaveLength(0);
	});

	it("reverts the item to BACKLOG when the only instance's dates are cleared", async () => {
		const itemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			status: MediaItemStatus.COMPLETED,
		});
		const instanceId = await insertInstance({
			mediaItemId: itemId,
			startedAt: "2024-01-01",
			completedAt: "2024-01-15",
		});

		await saveInstanceForUser({ mediaItemId: itemId, instanceId }, USER_A);

		expect((await readItem(itemId))?.status).toBe(MediaItemStatus.BACKLOG);
	});

	it("keeps the item IN_PROGRESS when editing an older completed instance while a newer one is unfinished", async () => {
		const itemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			status: MediaItemStatus.IN_PROGRESS,
		});
		const olderInstanceId = await insertInstance({
			mediaItemId: itemId,
			startedAt: "2023-01-01",
			completedAt: "2023-01-15",
		});
		await insertInstance({
			mediaItemId: itemId,
			startedAt: "2024-01-01",
		});

		await saveInstanceForUser(
			{
				mediaItemId: itemId,
				instanceId: olderInstanceId,
				startedAt: "2023-01-01",
				completedAt: "2023-01-15",
				rating: "4",
			},
			USER_A,
		);

		expect((await readItem(itemId))?.status).toBe(MediaItemStatus.IN_PROGRESS);
	});

	it("keeps an ON_HOLD item ON_HOLD when saving its still-unfinished instance", async () => {
		const itemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			status: MediaItemStatus.ON_HOLD,
		});
		const instanceId = await insertInstance({
			mediaItemId: itemId,
			startedAt: "2024-01-01",
		});

		await saveInstanceForUser(
			{
				mediaItemId: itemId,
				instanceId,
				startedAt: "2024-01-01",
				reviewText: "Still paused",
			},
			USER_A,
		);

		expect((await readItem(itemId))?.status).toBe(MediaItemStatus.ON_HOLD);
	});

	it("completes a DROPPED item once its unfinished instance is saved with a completedAt date", async () => {
		const itemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			status: MediaItemStatus.DROPPED,
		});
		const instanceId = await insertInstance({
			mediaItemId: itemId,
			startedAt: "2024-01-01",
		});

		await saveInstanceForUser(
			{
				mediaItemId: itemId,
				instanceId,
				startedAt: "2024-01-01",
				completedAt: "2024-02-01",
			},
			USER_A,
		);

		expect((await readItem(itemId))?.status).toBe(MediaItemStatus.COMPLETED);
	});

	it("stamps statusChangedAt with the caller-supplied date when the status actually changes", async () => {
		const itemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			status: MediaItemStatus.BACKLOG,
		});

		await saveInstanceForUser(
			{
				mediaItemId: itemId,
				startedAt: "2024-06-01",
				today: "2024-06-01",
			},
			USER_A,
		);

		expect((await readItem(itemId))?.statusChangedAt).toBe("2024-06-01");
	});

	it("leaves statusChangedAt untouched when the derived status does not change", async () => {
		const itemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			status: MediaItemStatus.IN_PROGRESS,
		});
		const instanceId = await insertInstance({
			mediaItemId: itemId,
			startedAt: "2024-01-01",
		});

		await saveInstanceForUser(
			{
				mediaItemId: itemId,
				instanceId,
				startedAt: "2024-01-01",
				reviewText: "Still reading",
				today: "2024-06-01",
			},
			USER_A,
		);

		expect((await readItem(itemId))?.statusChangedAt).toBeNull();
	});
});

describe("progress update history", () => {
	function progressUpdatesFor(instanceId: number) {
		return testDb
			.select()
			.from(mediaItemProgressUpdates)
			.where(eq(mediaItemProgressUpdates.mediaItemInstanceId, instanceId));
	}

	it("records a history row with the delta when progressPercent changes", async () => {
		const itemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
		});
		const instanceId = await insertInstance({
			mediaItemId: itemId,
			startedAt: "2024-01-01",
			progressPercent: "10",
		});

		await saveInstanceForUser(
			{ mediaItemId: itemId, instanceId, progressPercent: "35" },
			USER_A,
		);

		const rows = await progressUpdatesFor(instanceId);
		expect(rows).toHaveLength(1);
		expect(Number(rows[0]?.progressPercentDelta)).toBe(25);
	});

	it("records no history row when progressPercent is saved unchanged", async () => {
		const itemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
		});
		const instanceId = await insertInstance({
			mediaItemId: itemId,
			startedAt: "2024-01-01",
			progressPercent: "10",
		});

		await saveInstanceForUser(
			{ mediaItemId: itemId, instanceId, progressPercent: "10" },
			USER_A,
		);

		expect(await progressUpdatesFor(instanceId)).toHaveLength(0);
	});

	it("records a history row with the full value as the delta for a new instance's initial progress", async () => {
		const itemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
		});

		await saveInstanceForUser(
			{ mediaItemId: itemId, startedAt: "2024-01-01", progressPercent: "15" },
			USER_A,
		);

		const [instance] = await testDb
			.select({ id: mediaItemInstances.id })
			.from(mediaItemInstances)
			.where(eq(mediaItemInstances.mediaItemId, itemId));
		const rows = await progressUpdatesFor(instance?.id ?? -1);
		expect(rows).toHaveLength(1);
		expect(Number(rows[0]?.progressPercentDelta)).toBe(15);
	});

	it("records a history row for the remaining delta when completedAt is saved through the edit form", async () => {
		const itemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
		});
		const instanceId = await insertInstance({
			mediaItemId: itemId,
			startedAt: "2024-01-01",
			progressPercent: "60",
		});

		await saveInstanceForUser(
			{ mediaItemId: itemId, instanceId, completedAt: "2024-01-20" },
			USER_A,
		);

		const rows = await progressUpdatesFor(instanceId);
		expect(rows).toHaveLength(1);
		expect(Number(rows[0]?.progressPercentDelta)).toBe(40);
	});

	it("records a history row for the remaining delta when completed via the status dropdown", async () => {
		const itemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			status: MediaItemStatus.IN_PROGRESS,
		});
		const instanceId = await insertInstance({
			mediaItemId: itemId,
			startedAt: "2024-01-01",
			progressPercent: "60",
		});

		await updateMediaItemStatusForUser(
			itemId,
			MediaItemStatus.COMPLETED,
			USER_A,
		);

		const rows = await progressUpdatesFor(instanceId);
		expect(rows).toHaveLength(1);
		expect(Number(rows[0]?.progressPercentDelta)).toBe(40);
	});
});

describe("updateInstanceProgressForUser", () => {
	function progressUpdatesFor(instanceId: number) {
		return testDb
			.select()
			.from(mediaItemProgressUpdates)
			.where(eq(mediaItemProgressUpdates.mediaItemInstanceId, instanceId));
	}

	it("updates only progressPercent, leaving the instance's other fields untouched", async () => {
		const itemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
		});
		const instanceId = await insertInstance({
			mediaItemId: itemId,
			startedAt: "2024-01-01",
			progressPercent: "10",
			reviewText: "So far so good",
			rating: "4.0",
			consumptionInfo: { method: "ebook" },
		});

		await updateInstanceProgressForUser(instanceId, "55", USER_A, "2024-01-10");

		const details = await getMediaItemDetailsForUser(itemId, USER_A);
		const instance = details.instances[0];
		expect(instance?.progressPercent).toBe(55);
		expect(instance?.reviewText).toBe("So far so good");
		expect(instance?.rating).toBe(4);
		expect(instance?.consumptionInfo).toEqual({ method: "ebook" });
		expect(instance?.startedAt).toBe("2024-01-01");
	});

	it("logs a progress-update row reflecting the delta", async () => {
		const itemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
		});
		const instanceId = await insertInstance({
			mediaItemId: itemId,
			startedAt: "2024-01-01",
			progressPercent: "10",
		});

		await updateInstanceProgressForUser(instanceId, "40", USER_A, "2024-01-10");

		const rows = await progressUpdatesFor(instanceId);
		expect(rows).toHaveLength(1);
		expect(Number(rows[0]?.progressPercentDelta)).toBe(30);
	});

	it("rejects updating an instance belonging to another user's item", async () => {
		const { itemB } = await seedBothUsersOwnSameItem();
		const instanceId = await insertInstance({
			mediaItemId: itemB,
			startedAt: "2024-01-01",
			progressPercent: "10",
		});

		await expect(
			updateInstanceProgressForUser(instanceId, "90", USER_A, "2024-01-10"),
		).rejects.toThrow("Media item not found");

		const details = await getMediaItemDetailsForUser(itemB, USER_B);
		expect(details.instances[0]?.progressPercent).toBe(10);
	});
});

describe("saveInstanceForUser series completion confirmation", () => {
	it("returns a confirmation and leaves the series status unchanged when saving a completedAt date finishes the last active item of an Ongoing series", async () => {
		const seriesId = await insertSeries({
			userId: USER_A,
			name: "Ongoing Trilogy",
			type: MediaItemType.BOOK,
			isOngoing: true,
		});
		await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			seriesId,
			status: MediaItemStatus.COMPLETED,
		});
		const itemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			seriesId,
			status: MediaItemStatus.IN_PROGRESS,
		});
		const instanceId = await insertInstance({
			mediaItemId: itemId,
			startedAt: "2024-01-01",
		});

		const confirmation = await saveInstanceForUser(
			{ mediaItemId: itemId, instanceId, completedAt: "2024-02-01" },
			USER_A,
		);

		expect(confirmation).toEqual({ seriesId, seriesName: "Ongoing Trilogy" });
		const [seriesRow] = await testDb
			.select({ status: series.status })
			.from(series)
			.where(eq(series.id, seriesId));
		expect(seriesRow?.status).not.toBe(MediaItemStatus.COMPLETED);
	});

	it("returns null when saving an unrelated field on an instance whose item is already complete", async () => {
		const seriesId = await insertSeries({
			userId: USER_A,
			name: "Already Done Trilogy",
			type: MediaItemType.BOOK,
		});
		const itemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			seriesId,
			status: MediaItemStatus.COMPLETED,
		});
		const instanceId = await insertInstance({
			mediaItemId: itemId,
			startedAt: "2024-01-01",
			completedAt: "2024-01-15",
		});

		const confirmation = await saveInstanceForUser(
			{ mediaItemId: itemId, instanceId, reviewText: "Great book." },
			USER_A,
		);

		expect(confirmation).toBeNull();
	});
});

describe("updateMediaItemStatusForUser", () => {
	it("sets the unfinished instance's progressPercent to 100 when completing", async () => {
		const itemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			status: MediaItemStatus.IN_PROGRESS,
		});
		const instanceId = await insertInstance({
			mediaItemId: itemId,
			startedAt: "2024-01-01",
			progressPercent: "42",
		});

		await updateMediaItemStatusForUser(
			itemId,
			MediaItemStatus.COMPLETED,
			USER_A,
		);

		const details = await getMediaItemDetailsForUser(itemId, USER_A);
		const instance = details.instances.find((i) => i.id === instanceId);
		expect(instance?.progressPercent).toBe(100);
		expect(instance?.completedAt).not.toBeNull();
	});

	it("leaves the unfinished instance's progressPercent untouched when dropping", async () => {
		const itemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			status: MediaItemStatus.IN_PROGRESS,
		});
		const instanceId = await insertInstance({
			mediaItemId: itemId,
			startedAt: "2024-01-01",
			progressPercent: "42",
		});

		await updateMediaItemStatusForUser(itemId, MediaItemStatus.DROPPED, USER_A);

		const details = await getMediaItemDetailsForUser(itemId, USER_A);
		const instance = details.instances.find((i) => i.id === instanceId);
		expect(instance?.progressPercent).toBe(42);
		expect(instance?.completedAt).toBeNull();
	});

	it("leaves the unfinished instance's progressPercent untouched when putting on hold", async () => {
		const itemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			status: MediaItemStatus.IN_PROGRESS,
		});
		const instanceId = await insertInstance({
			mediaItemId: itemId,
			startedAt: "2024-01-01",
			progressPercent: "42",
		});

		await updateMediaItemStatusForUser(itemId, MediaItemStatus.ON_HOLD, USER_A);

		const details = await getMediaItemDetailsForUser(itemId, USER_A);
		const instance = details.instances.find((i) => i.id === instanceId);
		expect(instance?.progressPercent).toBe(42);
		expect(instance?.completedAt).toBeNull();
	});

	it("stamps statusChangedAt with today's date when the status actually changes", async () => {
		const itemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			status: MediaItemStatus.IN_PROGRESS,
		});

		await updateMediaItemStatusForUser(itemId, MediaItemStatus.ON_HOLD, USER_A);

		const details = await getMediaItemDetailsForUser(itemId, USER_A);
		const today = new Date().toISOString().slice(0, 10);
		expect(details.statusChangedAt).toBe(today);
	});

	it("stamps statusChangedAt with the caller-supplied date instead of the server's own date", async () => {
		const itemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			status: MediaItemStatus.IN_PROGRESS,
		});

		await updateMediaItemStatusForUser(
			itemId,
			MediaItemStatus.ON_HOLD,
			USER_A,
			"2024-06-01",
		);

		const details = await getMediaItemDetailsForUser(itemId, USER_A);
		expect(details.statusChangedAt).toBe("2024-06-01");
	});

	it("leaves statusChangedAt untouched when the status does not change", async () => {
		const itemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			status: MediaItemStatus.ON_HOLD,
		});
		await updateMediaItemStatusForUser(itemId, MediaItemStatus.ON_HOLD, USER_A);
		const stampedDetails = await getMediaItemDetailsForUser(itemId, USER_A);
		const stampedAt = stampedDetails.statusChangedAt;

		await updateMediaItemStatusForUser(itemId, MediaItemStatus.ON_HOLD, USER_A);

		const details = await getMediaItemDetailsForUser(itemId, USER_A);
		expect(details.statusChangedAt).toBe(stampedAt);
	});

	it("creates a new unfinished instance when starting an item with none", async () => {
		const itemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			status: MediaItemStatus.BACKLOG,
		});

		await updateMediaItemStatusForUser(
			itemId,
			MediaItemStatus.IN_PROGRESS,
			USER_A,
		);

		const details = await getMediaItemDetailsForUser(itemId, USER_A);
		expect(details.instances).toHaveLength(1);
		expect(details.instances[0]?.startedAt).not.toBeNull();
		expect(details.instances[0]?.completedAt).toBeNull();
	});

	it("stores the drop reason when dropping an item", async () => {
		const itemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			status: MediaItemStatus.BACKLOG,
		});

		await updateMediaItemStatusForUser(
			itemId,
			MediaItemStatus.DROPPED,
			USER_A,
			undefined,
			"Lost interest",
		);

		const details = await getMediaItemDetailsForUser(itemId, USER_A);
		expect(details.droppedReason).toBe("Lost interest");
	});

	it("stores no drop reason when dropping without one", async () => {
		const itemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			status: MediaItemStatus.BACKLOG,
		});

		await updateMediaItemStatusForUser(itemId, MediaItemStatus.DROPPED, USER_A);

		const details = await getMediaItemDetailsForUser(itemId, USER_A);
		expect(details.droppedReason).toBeNull();
	});

	it("clears the drop reason once a dropped item is resumed", async () => {
		const itemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			status: MediaItemStatus.BACKLOG,
		});
		await updateMediaItemStatusForUser(
			itemId,
			MediaItemStatus.DROPPED,
			USER_A,
			undefined,
			"Lost interest",
		);

		await updateMediaItemStatusForUser(
			itemId,
			MediaItemStatus.IN_PROGRESS,
			USER_A,
		);

		const details = await getMediaItemDetailsForUser(itemId, USER_A);
		expect(details.droppedReason).toBeNull();
	});

	it("returns a confirmation and leaves the series status unchanged when completing the last active item of an Ongoing series", async () => {
		const seriesId = await insertSeries({
			userId: USER_A,
			name: "Ongoing Trilogy",
			type: MediaItemType.BOOK,
			isOngoing: true,
		});
		await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			seriesId,
			status: MediaItemStatus.COMPLETED,
		});
		const itemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			seriesId,
			status: MediaItemStatus.IN_PROGRESS,
		});

		const confirmation = await updateMediaItemStatusForUser(
			itemId,
			MediaItemStatus.COMPLETED,
			USER_A,
		);

		expect(confirmation).toEqual({ seriesId, seriesName: "Ongoing Trilogy" });
		const [seriesRow] = await testDb
			.select({ status: series.status })
			.from(series)
			.where(eq(series.id, seriesId));
		expect(seriesRow?.status).not.toBe(MediaItemStatus.COMPLETED);
	});

	it("returns null and completes the series normally when the series is already marked Complete", async () => {
		const seriesId = await insertSeries({
			userId: USER_A,
			name: "Finished Trilogy",
			type: MediaItemType.BOOK,
			isOngoing: false,
		});
		const itemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			seriesId,
			status: MediaItemStatus.IN_PROGRESS,
		});

		const confirmation = await updateMediaItemStatusForUser(
			itemId,
			MediaItemStatus.COMPLETED,
			USER_A,
		);

		expect(confirmation).toBeNull();
		const [seriesRow] = await testDb
			.select({ status: series.status })
			.from(series)
			.where(eq(series.id, seriesId));
		expect(seriesRow?.status).toBe(MediaItemStatus.COMPLETED);
	});
});

describe("updateMediaItemStatusForUser demoting a stale NEXT_UP", () => {
	it("demotes an earlier explicit NEXT_UP episode to BACKLOG when a later episode is started", async () => {
		const seriesId = await insertSeries({
			userId: USER_A,
			name: "Serial",
			type: MediaItemType.PODCAST,
		});
		const episode2 = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.PODCAST,
			seriesId,
			status: MediaItemStatus.NEXT_UP,
			metadata: { episodeNumbers: [2] },
		});
		const episode3 = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.PODCAST,
			seriesId,
			status: MediaItemStatus.BACKLOG,
			metadata: { episodeNumbers: [3] },
		});

		await updateMediaItemStatusForUser(
			episode3,
			MediaItemStatus.IN_PROGRESS,
			USER_A,
		);

		expect((await readItem(episode2))?.status).toBe(MediaItemStatus.BACKLOG);
	});

	it("leaves a later explicit NEXT_UP episode untouched when an earlier episode is started", async () => {
		const seriesId = await insertSeries({
			userId: USER_A,
			name: "Serial",
			type: MediaItemType.PODCAST,
		});
		const episode3 = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.PODCAST,
			seriesId,
			status: MediaItemStatus.BACKLOG,
			metadata: { episodeNumbers: [3] },
		});
		const episode6 = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.PODCAST,
			seriesId,
			status: MediaItemStatus.NEXT_UP,
			metadata: { episodeNumbers: [6] },
		});

		await updateMediaItemStatusForUser(
			episode3,
			MediaItemStatus.IN_PROGRESS,
			USER_A,
		);

		expect((await readItem(episode6))?.status).toBe(MediaItemStatus.NEXT_UP);
	});
});

describe("deleteInstanceForUser", () => {
	it("keeps an ON_HOLD item ON_HOLD when deleting an unrelated instance leaves one still unfinished", async () => {
		const itemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			status: MediaItemStatus.ON_HOLD,
		});
		const oldCompletedInstanceId = await insertInstance({
			mediaItemId: itemId,
			startedAt: "2023-01-01",
			completedAt: "2023-01-15",
		});
		await insertInstance({
			mediaItemId: itemId,
			startedAt: "2024-01-01",
		});

		await deleteInstanceForUser(oldCompletedInstanceId, USER_A);

		const [row] = await testDb
			.select({ status: mediaItems.status })
			.from(mediaItems)
			.where(eq(mediaItems.id, itemId));
		expect(row?.status).toBe(MediaItemStatus.ON_HOLD);
	});

	it("returns a confirmation and leaves the series status unchanged when deleting an instance newly completes the last active item of an Ongoing series", async () => {
		const seriesId = await insertSeries({
			userId: USER_A,
			name: "Ongoing Trilogy",
			type: MediaItemType.BOOK,
			isOngoing: true,
		});
		await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			seriesId,
			status: MediaItemStatus.COMPLETED,
		});
		const itemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			seriesId,
			status: MediaItemStatus.IN_PROGRESS,
		});
		await insertInstance({
			mediaItemId: itemId,
			startedAt: "2023-01-01",
			completedAt: "2023-01-15",
		});
		const unfinishedInstanceId = await insertInstance({
			mediaItemId: itemId,
			startedAt: "2024-01-01",
		});

		const confirmation = await deleteInstanceForUser(
			unfinishedInstanceId,
			USER_A,
		);

		expect(confirmation).toEqual({ seriesId, seriesName: "Ongoing Trilogy" });
		const [seriesRow] = await testDb
			.select({ status: series.status })
			.from(series)
			.where(eq(series.id, seriesId));
		expect(seriesRow?.status).not.toBe(MediaItemStatus.COMPLETED);
	});

	it("is a no-op for an instance belonging to another user's item", async () => {
		const { itemB } = await seedBothUsersOwnSameItem();
		const instanceId = await insertInstance({
			mediaItemId: itemB,
			startedAt: "2024-01-01",
		});

		await deleteInstanceForUser(instanceId, USER_A);

		const remaining = await testDb
			.select()
			.from(mediaItemInstances)
			.where(eq(mediaItemInstances.id, instanceId));
		expect(remaining).toHaveLength(1);
	});

	it("stamps statusChangedAt with the caller-supplied date when deleting changes the status", async () => {
		const itemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
			status: MediaItemStatus.COMPLETED,
		});
		const instanceId = await insertInstance({
			mediaItemId: itemId,
			startedAt: "2024-01-01",
			completedAt: "2024-01-15",
		});

		await deleteInstanceForUser(instanceId, USER_A, "2024-06-01");

		const [row] = await testDb
			.select({ statusChangedAt: mediaItems.statusChangedAt })
			.from(mediaItems)
			.where(eq(mediaItems.id, itemId));
		expect(row?.statusChangedAt).toBe("2024-06-01");
	});
});

describe("getMediaItemDetailsForUser resource links", () => {
	it("includes a previously added resource link", async () => {
		const itemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
		});
		await insertResourceLink({
			mediaItemId: itemId,
			url: "https://thehistoryblog.com/bath",
			title: "Walking Jane Austen's Bath",
		});

		const details = await getMediaItemDetailsForUser(itemId, USER_A);

		expect(details.resourceLinks).toEqual([
			expect.objectContaining({
				url: "https://thehistoryblog.com/bath",
				title: "Walking Jane Austen's Bath",
			}),
		]);
	});
});

describe("getMediaItemDetailsForUser creators", () => {
	it("includes every creator linked to the item, in credited order", async () => {
		const itemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
		});
		const fletcher = await insertCreator({
			userId: USER_A,
			name: "John Fletcher",
		});
		const shakespeare = await insertCreator({
			userId: USER_A,
			name: "William Shakespeare",
		});
		await insertMediaItemCreator({ mediaItemId: itemId, creatorId: fletcher });
		await insertMediaItemCreator({
			mediaItemId: itemId,
			creatorId: shakespeare,
			position: 1,
		});

		const details = await getMediaItemDetailsForUser(itemId, USER_A);

		expect(details.creators).toEqual([
			{ id: fletcher, name: "John Fletcher" },
			{ id: shakespeare, name: "William Shakespeare" },
		]);
	});

	it("returns an empty creators list for an item with none linked", async () => {
		const itemId = await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.BOOK,
		});

		const details = await getMediaItemDetailsForUser(itemId, USER_A);

		expect(details.creators).toEqual([]);
	});
});
