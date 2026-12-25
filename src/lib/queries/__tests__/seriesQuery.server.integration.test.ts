import { beforeEach, describe, expect, it, vi } from "vitest";

import {
	MediaItemStatus,
	MediaItemType,
	NextItemStatus,
	PurchaseStatus,
} from "#/lib/enums";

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
import { mediaItems, series } from "#/database/schema";
import { testDb } from "#/tests/integration/db";
import {
	insertCreator,
	insertMediaItem,
	insertSeries,
	truncateAll,
} from "#/tests/integration/helpers";
import {
	runSeriesQuery,
	syncSeriesStatus,
	syncSeriesStatusWithCompletionConfirmation,
} from "../seriesQuery.server";

const USER = "test-user";

beforeEach(() => truncateAll());

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Insert a series row and return its id. */
async function makeSeries(
	overrides: {
		name?: string;
		type?: MediaItemType;
		status?: MediaItemStatus;
		isOngoing?: boolean;
		rating?: string;
	} = {},
): Promise<number> {
	return insertSeries({
		userId: USER,
		name: overrides.name ?? "Test Series",
		type: overrides.type ?? MediaItemType.BOOK,
		status: overrides.status,
	});
}

/** Insert a media item belonging to a series and return its id. */
async function addItemToSeries(
	seriesId: number,
	userId = USER,
	metadataOverrides: {
		title?: string;
		metadata?: Record<string, unknown>;
	} = {},
): Promise<number> {
	return insertMediaItem({
		type: MediaItemType.BOOK,
		...metadataOverrides,
		userId,
		seriesId,
	});
}

/** Set isOngoing and/or rating directly on a series row (fields not exposed by insertSeries). */
async function patchSeries(
	seriesId: number,
	patch: { isOngoing?: boolean; rating?: string },
) {
	await testDb.update(series).set(patch).where(eq(series.id, seriesId));
}

// ---------------------------------------------------------------------------
// User scoping
// ---------------------------------------------------------------------------

describe("user scoping", () => {
	it("returns only series belonging to the requesting user", async () => {
		await insertSeries({
			userId: USER,
			name: "Mine",
			type: MediaItemType.BOOK,
		});
		await insertSeries({
			userId: "other-user",
			name: "Theirs",
			type: MediaItemType.BOOK,
		});

		const result = await runSeriesQuery({}, USER);

		expect(result.items).toHaveLength(1);
		expect(result.items[0].name).toBe("Mine");
	});
});

// ---------------------------------------------------------------------------
// Item count (the correlated subquery)
// ---------------------------------------------------------------------------

describe("item count", () => {
	it("returns 0 for a series with no items", async () => {
		await makeSeries({ name: "Empty" });

		const result = await runSeriesQuery({}, USER);

		expect(result.items[0].itemCount).toBe(0);
	});

	it("returns the correct count for a series with multiple items", async () => {
		const seriesId = await makeSeries({ name: "Three Items" });
		await addItemToSeries(seriesId);
		await addItemToSeries(seriesId);
		await addItemToSeries(seriesId);

		const result = await runSeriesQuery({}, USER);

		expect(result.items[0].itemCount).toBe(3);
	});

	it("counts each series independently — no cross-contamination", async () => {
		const seriesAId = await makeSeries({ name: "Series A" });
		const seriesBId = await makeSeries({ name: "Series B" });
		await addItemToSeries(seriesAId);
		await addItemToSeries(seriesAId);
		await addItemToSeries(seriesBId);

		const result = await runSeriesQuery(
			{ sortBy: "name", sortDirection: "asc" },
			USER,
		);

		const seriesA = result.items.find((item) => item.name === "Series A");
		const seriesB = result.items.find((item) => item.name === "Series B");
		expect(seriesA?.itemCount).toBe(2);
		expect(seriesB?.itemCount).toBe(1);
	});

	it("does not count items belonging to a different user", async () => {
		const seriesId = await makeSeries({ name: "Shared Series" });
		await addItemToSeries(seriesId, USER);
		await addItemToSeries(seriesId, "other-user");

		const result = await runSeriesQuery({}, USER);

		expect(result.items[0].itemCount).toBe(1);
	});
});

// ---------------------------------------------------------------------------
// Finished item count (the correlated subquery)
// ---------------------------------------------------------------------------

describe("finished item count", () => {
	it("counts only items with status done", async () => {
		const seriesId = await makeSeries({ name: "Mixed Statuses" });
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.BOOK,
			seriesId,
			status: MediaItemStatus.COMPLETED,
		});
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.BOOK,
			seriesId,
			status: MediaItemStatus.COMPLETED,
		});
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.BOOK,
			seriesId,
			status: MediaItemStatus.IN_PROGRESS,
		});
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.BOOK,
			seriesId,
			status: MediaItemStatus.DROPPED,
		});

		const result = await runSeriesQuery({}, USER);

		expect(result.items[0].finishedItemCount).toBe(2);
	});

	it("returns 0 for a series with no items", async () => {
		await makeSeries({ name: "Empty" });

		const result = await runSeriesQuery({}, USER);

		expect(result.items[0].finishedItemCount).toBe(0);
	});
});

// ---------------------------------------------------------------------------
// Cover items (the correlated subquery)
// ---------------------------------------------------------------------------

describe("cover items", () => {
	it("returns at most 4 covers, ordered by seriesBookNumber", async () => {
		const seriesId = await makeSeries({ name: "Six Books" });
		for (let bookNumber = 1; bookNumber <= 6; bookNumber++) {
			await insertMediaItem({
				userId: USER,
				type: MediaItemType.BOOK,
				seriesId,
				title: `Book ${bookNumber}`,
				coverImageUrl: `/book-${bookNumber}.jpg`,
				metadata: { seriesBookNumber: String(bookNumber) },
			});
		}

		const result = await runSeriesQuery({}, USER);

		expect(result.items[0].coverItems).toEqual([
			{ coverImageUrl: "/book-1.jpg", title: "Book 1" },
			{ coverImageUrl: "/book-2.jpg", title: "Book 2" },
			{ coverImageUrl: "/book-3.jpg", title: "Book 3" },
			{ coverImageUrl: "/book-4.jpg", title: "Book 4" },
		]);
	});

	it("keeps an item with no cover, alongside its title, instead of skipping it", async () => {
		const seriesId = await makeSeries({ name: "Missing Cover" });
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.BOOK,
			seriesId,
			title: "Has Cover",
			coverImageUrl: "/has-cover.jpg",
			metadata: { seriesBookNumber: "1" },
		});
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.BOOK,
			seriesId,
			title: "No Cover",
			metadata: { seriesBookNumber: "2" },
		});

		const result = await runSeriesQuery({}, USER);

		expect(result.items[0].coverItems).toEqual([
			{ coverImageUrl: "/has-cover.jpg", title: "Has Cover" },
			{ coverImageUrl: null, title: "No Cover" },
		]);
	});

	it("returns an empty array for a series with no items", async () => {
		await makeSeries({ name: "Empty" });

		const result = await runSeriesQuery({}, USER);

		expect(result.items[0].coverItems).toEqual([]);
	});

	it("orders podcast episodes by episodeNumbers when seriesBookNumber is absent, even if releaseDate is out of order", async () => {
		const seriesId = await makeSeries({
			name: "Podcast Arcs",
			type: MediaItemType.PODCAST,
		});
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.PODCAST,
			seriesId,
			title: "Episode 2",
			coverImageUrl: "/ep-2.jpg",
			releaseDate: "2026-01-01",
			metadata: { episodeNumbers: [2] },
		});
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.PODCAST,
			seriesId,
			title: "Episode 1",
			coverImageUrl: "/ep-1.jpg",
			releaseDate: "2026-02-01",
			metadata: { episodeNumbers: [1] },
		});

		const result = await runSeriesQuery({}, USER);

		expect(result.items[0].coverItems).toEqual([
			{ coverImageUrl: "/ep-1.jpg", title: "Episode 1" },
			{ coverImageUrl: "/ep-2.jpg", title: "Episode 2" },
		]);
	});

	it("does not fail the query when firstPublishedAt is not a parseable date", async () => {
		const seriesId = await makeSeries({ name: "Malformed Podcast" });
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.PODCAST,
			seriesId,
			title: "Malformed",
			metadata: { firstPublishedAt: "unknown" },
		});

		const result = await runSeriesQuery({}, USER);

		expect(result.items[0].coverItems).toEqual([
			{ coverImageUrl: null, title: "Malformed" },
		]);
	});
});

describe("shared creator name", () => {
	it("returns the creator's name when every item in the series shares it", async () => {
		const creatorId = await insertCreator({
			userId: USER,
			name: "Frank Herbert",
		});
		const seriesId = await makeSeries({ name: "Dune Saga" });
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.BOOK,
			seriesId,
			creatorId,
		});
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.BOOK,
			seriesId,
			creatorId,
		});

		const result = await runSeriesQuery({}, USER);

		expect(result.items[0].creatorName).toBe("Frank Herbert");
	});

	it("returns null when the series' items have different creators", async () => {
		const creatorA = await insertCreator({
			userId: USER,
			name: "Frank Herbert",
		});
		const creatorB = await insertCreator({
			userId: USER,
			name: "Brian Herbert",
		});
		const seriesId = await makeSeries({ name: "Mixed Authors" });
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.BOOK,
			seriesId,
			creatorId: creatorA,
		});
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.BOOK,
			seriesId,
			creatorId: creatorB,
		});

		const result = await runSeriesQuery({}, USER);

		expect(result.items[0].creatorName).toBeNull();
	});

	it("returns null when any item in the series has no creator", async () => {
		const creatorId = await insertCreator({
			userId: USER,
			name: "Frank Herbert",
		});
		const seriesId = await makeSeries({ name: "Partially Attributed" });
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.BOOK,
			seriesId,
			creatorId,
		});
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.BOOK,
			seriesId,
		});

		const result = await runSeriesQuery({}, USER);

		expect(result.items[0].creatorName).toBeNull();
	});

	it("returns null for a series with no items", async () => {
		await makeSeries({ name: "Empty" });

		const result = await runSeriesQuery({}, USER);

		expect(result.items[0].creatorName).toBeNull();
	});
});

// ---------------------------------------------------------------------------
// Filters
// ---------------------------------------------------------------------------

describe("mediaType filter", () => {
	it("returns only series of the requested type", async () => {
		await makeSeries({ name: "Books", type: MediaItemType.BOOK });
		await makeSeries({ name: "Movies", type: MediaItemType.MOVIE });

		const result = await runSeriesQuery(
			{ mediaTypes: [MediaItemType.BOOK] },
			USER,
		);

		expect(result.items).toHaveLength(1);
		expect(result.items[0].name).toBe("Books");
	});
});

describe("status filter", () => {
	it("returns only series with a matching status", async () => {
		await makeSeries({ name: "Done", status: MediaItemStatus.COMPLETED });
		await makeSeries({ name: "Queued", status: MediaItemStatus.BACKLOG });

		const result = await runSeriesQuery(
			{ statuses: [MediaItemStatus.COMPLETED] },
			USER,
		);

		expect(result.items).toHaveLength(1);
		expect(result.items[0].name).toBe("Done");
	});
});

describe("isSeriesOngoing filter", () => {
	it("returns only ongoing series when isSeriesOngoing is true", async () => {
		const ongoingId = await makeSeries({ name: "Ongoing" });
		await makeSeries({ name: "Complete" });
		await patchSeries(ongoingId, { isOngoing: true });

		const result = await runSeriesQuery({ isSeriesOngoing: true }, USER);

		expect(result.items).toHaveLength(1);
		expect(result.items[0].name).toBe("Ongoing");
	});

	it("returns only complete series when isSeriesOngoing is false", async () => {
		const ongoingId = await makeSeries({ name: "Ongoing" });
		await makeSeries({ name: "Complete" });
		await patchSeries(ongoingId, { isOngoing: true });

		const result = await runSeriesQuery({ isSeriesOngoing: false }, USER);

		expect(result.items).toHaveLength(1);
		expect(result.items[0].name).toBe("Complete");
	});

	it("returns all series when isSeriesOngoing is not set", async () => {
		const ongoingId = await makeSeries({ name: "Ongoing" });
		await makeSeries({ name: "Complete" });
		await patchSeries(ongoingId, { isOngoing: true });

		const result = await runSeriesQuery({}, USER);

		expect(result.items).toHaveLength(2);
	});
});

// ---------------------------------------------------------------------------
// Sort fields
// ---------------------------------------------------------------------------

describe("sort by name", () => {
	it("returns series in ascending alphabetical order by sortName (default)", async () => {
		await makeSeries({ name: "Gamma" });
		await makeSeries({ name: "Alpha" });
		await makeSeries({ name: "Beta" });

		const result = await runSeriesQuery({}, USER);

		expect(result.items.map((item) => item.name)).toEqual([
			"Alpha",
			"Beta",
			"Gamma",
		]);
	});

	it("sorts by name ignoring leading 'The'", async () => {
		await makeSeries({ name: "The Expanse" });
		await makeSeries({ name: "Dune" });

		const result = await runSeriesQuery(
			{ sortBy: "name", sortDirection: "asc" },
			USER,
		);

		// sortName for "The Expanse" is "Expanse", which comes after "Dune"
		expect(result.items.map((item) => item.name)).toEqual([
			"Dune",
			"The Expanse",
		]);
	});

	it("breaks name ties by id, both ascending and descending", async () => {
		const firstId = await makeSeries({ name: "Duplicate" });
		const secondId = await makeSeries({ name: "Duplicate" });

		const ascending = await runSeriesQuery(
			{ sortBy: "name", sortDirection: "asc" },
			USER,
		);
		const descending = await runSeriesQuery(
			{ sortBy: "name", sortDirection: "desc" },
			USER,
		);

		expect(ascending.items.map((item) => item.id)).toEqual([firstId, secondId]);
		expect(descending.items.map((item) => item.id)).toEqual([
			firstId,
			secondId,
		]);
	});
});

describe("sort by status", () => {
	const STATUS_RANKING = [
		MediaItemStatus.BACKLOG,
		MediaItemStatus.WAITING_FOR_NEXT_RELEASE,
		MediaItemStatus.ON_HOLD,
		MediaItemStatus.NEXT_UP,
		MediaItemStatus.IN_PROGRESS,
		MediaItemStatus.COMPLETED,
		MediaItemStatus.DROPPED,
	];

	it("returns waiting series ahead of on hold, next up and in progress when ascending", async () => {
		for (const status of [...STATUS_RANKING].reverse()) {
			await makeSeries({ name: status, status });
		}

		const result = await runSeriesQuery(
			{ sortBy: "status", sortDirection: "asc" },
			USER,
		);

		expect(result.items.map((item) => item.name)).toEqual(STATUS_RANKING);
	});

	it("breaks status ties by sortName", async () => {
		await makeSeries({
			name: "The Beta",
			status: MediaItemStatus.WAITING_FOR_NEXT_RELEASE,
		});
		await makeSeries({
			name: "Alpha",
			status: MediaItemStatus.WAITING_FOR_NEXT_RELEASE,
		});

		const result = await runSeriesQuery(
			{ sortBy: "status", sortDirection: "asc" },
			USER,
		);

		expect(result.items.map((item) => item.name)).toEqual([
			"Alpha",
			"The Beta",
		]);
	});
});

// ---------------------------------------------------------------------------
// nextItemStatus derivation (no longer a stored column)
// ---------------------------------------------------------------------------

describe("nextItemStatus derivation", () => {
	it("reports WAITING_FOR_RELEASE whenever the series status is waiting, regardless of the next item's purchase state", async () => {
		const seriesId = await makeSeries({
			status: MediaItemStatus.WAITING_FOR_NEXT_RELEASE,
		});
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.BOOK,
			seriesId,
			status: MediaItemStatus.WAITING_FOR_NEXT_RELEASE,
			purchaseStatus: PurchaseStatus.PURCHASED,
		});

		const result = await runSeriesQuery({}, USER);

		expect(result.items[0].nextItemStatus).toBe(
			NextItemStatus.WAITING_FOR_RELEASE,
		);
	});

	it("reports PURCHASED when the next item has been purchased", async () => {
		const seriesId = await makeSeries();
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.BOOK,
			seriesId,
			status: MediaItemStatus.BACKLOG,
			purchaseStatus: PurchaseStatus.PURCHASED,
		});

		const result = await runSeriesQuery({}, USER);

		expect(result.items[0].nextItemStatus).toBe(NextItemStatus.PURCHASED);
	});

	it("reports PURCHASED when the next item is free, which counts as ready like purchased", async () => {
		const seriesId = await makeSeries();
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.BOOK,
			seriesId,
			status: MediaItemStatus.BACKLOG,
			purchaseStatus: PurchaseStatus.FREE,
		});

		const result = await runSeriesQuery({}, USER);

		expect(result.items[0].nextItemStatus).toBe(NextItemStatus.PURCHASED);
	});

	it("reports AVAILABLE when the next item has not been purchased", async () => {
		const seriesId = await makeSeries();
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.BOOK,
			seriesId,
			status: MediaItemStatus.BACKLOG,
			purchaseStatus: PurchaseStatus.NOT_PURCHASED,
		});

		const result = await runSeriesQuery({}, USER);

		expect(result.items[0].nextItemStatus).toBe(NextItemStatus.AVAILABLE);
	});

	it("reports null when no item is a candidate next item", async () => {
		const seriesId = await makeSeries();
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.BOOK,
			seriesId,
			status: MediaItemStatus.COMPLETED,
		});

		const result = await runSeriesQuery({}, USER);

		expect(result.items[0].nextItemStatus).toBeNull();
	});

	it("picks the next podcast episode by episodeNumbers, not by releaseDate, when they disagree", async () => {
		const seriesId = await makeSeries({ type: MediaItemType.PODCAST });
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.PODCAST,
			seriesId,
			status: MediaItemStatus.IN_PROGRESS,
			releaseDate: "2026-01-03",
			metadata: { episodeNumbers: [3] },
		});
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.PODCAST,
			seriesId,
			status: MediaItemStatus.BACKLOG,
			purchaseStatus: PurchaseStatus.PURCHASED,
			releaseDate: "2026-01-05",
			metadata: { episodeNumbers: [4] },
		});
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.PODCAST,
			seriesId,
			status: MediaItemStatus.BACKLOG,
			purchaseStatus: PurchaseStatus.NOT_PURCHASED,
			releaseDate: "2026-01-04",
			metadata: { episodeNumbers: [5] },
		});

		const result = await runSeriesQuery({}, USER);

		expect(result.items[0].nextItemStatus).toBe(NextItemStatus.PURCHASED);
	});
});

// ---------------------------------------------------------------------------
// expectedReleaseDate (soonest across the series' WAITING_FOR_NEXT_RELEASE items)
// ---------------------------------------------------------------------------

describe("expectedReleaseDate", () => {
	it("returns the waiting item's expected release date", async () => {
		const seriesId = await makeSeries();
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.BOOK,
			seriesId,
			status: MediaItemStatus.WAITING_FOR_NEXT_RELEASE,
			expectedReleaseDate: "2027-06-01",
		});

		const result = await runSeriesQuery({}, USER);

		expect(result.items[0].expectedReleaseDate).toBe("2027-06-01");
	});

	it("returns the soonest date when multiple items are waiting", async () => {
		const seriesId = await makeSeries();
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.BOOK,
			seriesId,
			status: MediaItemStatus.WAITING_FOR_NEXT_RELEASE,
			expectedReleaseDate: "2027-09-01",
		});
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.BOOK,
			seriesId,
			status: MediaItemStatus.WAITING_FOR_NEXT_RELEASE,
			expectedReleaseDate: "2027-06-01",
		});

		const result = await runSeriesQuery({}, USER);

		expect(result.items[0].expectedReleaseDate).toBe("2027-06-01");
	});

	it("returns null when no waiting item carries an expected release date", async () => {
		const seriesId = await makeSeries({
			status: MediaItemStatus.WAITING_FOR_NEXT_RELEASE,
		});
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.BOOK,
			seriesId,
			status: MediaItemStatus.WAITING_FOR_NEXT_RELEASE,
		});

		const result = await runSeriesQuery({}, USER);

		expect(result.items[0].expectedReleaseDate).toBeNull();
	});

	it("returns null for a series that is not waiting, even if one of its items carries a date", async () => {
		const seriesId = await makeSeries();
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.BOOK,
			seriesId,
			status: MediaItemStatus.ON_HOLD,
			expectedReleaseDate: "2027-06-01",
		});

		const result = await runSeriesQuery({}, USER);

		expect(result.items[0].expectedReleaseDate).toBeNull();
	});
});

describe("sort by nextItemStatus", () => {
	it("orders purchased ahead of available ahead of waiting for release", async () => {
		const purchasedSeriesId = await makeSeries({ name: "Purchased" });
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.BOOK,
			seriesId: purchasedSeriesId,
			status: MediaItemStatus.BACKLOG,
			purchaseStatus: PurchaseStatus.PURCHASED,
		});

		const availableSeriesId = await makeSeries({ name: "Available" });
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.BOOK,
			seriesId: availableSeriesId,
			status: MediaItemStatus.BACKLOG,
			purchaseStatus: PurchaseStatus.NOT_PURCHASED,
		});

		await makeSeries({
			name: "Waiting",
			status: MediaItemStatus.WAITING_FOR_NEXT_RELEASE,
		});

		const result = await runSeriesQuery(
			{ sortBy: "nextItemStatus", sortDirection: "asc" },
			USER,
		);

		expect(result.items.map((item) => item.name)).toEqual([
			"Purchased",
			"Available",
			"Waiting",
		]);
	});

	it("sorts a series with no derivable next item after every other value", async () => {
		const purchasedSeriesId = await makeSeries({ name: "Purchased" });
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.BOOK,
			seriesId: purchasedSeriesId,
			status: MediaItemStatus.BACKLOG,
			purchaseStatus: PurchaseStatus.PURCHASED,
		});

		const noNextItemSeriesId = await makeSeries({ name: "No Next Item" });
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.BOOK,
			seriesId: noNextItemSeriesId,
			status: MediaItemStatus.COMPLETED,
		});

		const result = await runSeriesQuery(
			{ sortBy: "nextItemStatus", sortDirection: "asc" },
			USER,
		);

		expect(result.items.map((item) => item.name)).toEqual([
			"Purchased",
			"No Next Item",
		]);
	});
});

describe("sort by itemCount", () => {
	it("returns series sorted descending by item count", async () => {
		const largeId = await makeSeries({ name: "Large" });
		const smallId = await makeSeries({ name: "Small" });
		await addItemToSeries(largeId);
		await addItemToSeries(largeId);
		await addItemToSeries(largeId);
		await addItemToSeries(smallId);

		const result = await runSeriesQuery(
			{ sortBy: "itemCount", sortDirection: "desc" },
			USER,
		);

		expect(result.items[0].name).toBe("Large");
		expect(result.items[1].name).toBe("Small");
	});
});

// ---------------------------------------------------------------------------
// Rating parsing
// ---------------------------------------------------------------------------

describe("rating field", () => {
	it("parses a decimal rating string to a number", async () => {
		const seriesId = await makeSeries({ name: "Rated" });
		await patchSeries(seriesId, { rating: "4.5" });

		const result = await runSeriesQuery({}, USER);

		expect(result.items[0].rating).toBe(4.5);
	});

	it("returns 0 when rating is null", async () => {
		await makeSeries({ name: "Unrated" });

		const result = await runSeriesQuery({}, USER);

		expect(result.items[0].rating).toBe(0);
	});
});

// ---------------------------------------------------------------------------
// titleQuery filter
// ---------------------------------------------------------------------------

describe("titleQuery filter", () => {
	it("matches on series name (case-insensitive)", async () => {
		await makeSeries({ name: "The Stormlight Archive" });
		await makeSeries({ name: "Dune" });

		const result = await runSeriesQuery({ titleQuery: "stormlight" }, USER);

		expect(result.items).toHaveLength(1);
		expect(result.items[0].name).toBe("The Stormlight Archive");
	});

	it("returns no results when nothing matches", async () => {
		await makeSeries({ name: "The Stormlight Archive" });

		const result = await runSeriesQuery({ titleQuery: "zzznomatch" }, USER);

		expect(result.items).toHaveLength(0);
	});

	it("matches on item title within the series", async () => {
		const matchingId = await makeSeries({ name: "Series A" });
		const nonMatchingId = await makeSeries({ name: "Series B" });
		await addItemToSeries(matchingId, USER, { title: "The Way of Kings" });
		await addItemToSeries(nonMatchingId, USER, { title: "Something Else" });

		const result = await runSeriesQuery({ titleQuery: "way of kings" }, USER);

		expect(result.items).toHaveLength(1);
		expect(result.items[0].name).toBe("Series A");
	});

	it("matches on author in item metadata", async () => {
		const matchingId = await makeSeries({ name: "The Way of Kings" });
		const nonMatchingId = await makeSeries({ name: "The Dark Tower" });
		await addItemToSeries(matchingId, USER, {
			metadata: { author: "Brandon Sanderson" },
		});
		await addItemToSeries(nonMatchingId, USER, {
			metadata: { author: "Stephen King" },
		});

		const result = await runSeriesQuery({ titleQuery: "sanderson" }, USER);

		expect(result.items).toHaveLength(1);
		expect(result.items[0].name).toBe("The Way of Kings");
	});

	it("matches on director in item metadata", async () => {
		const matchingId = await makeSeries({ name: "The Dark Knight" });
		const nonMatchingId = await makeSeries({ name: "Terminator" });
		await addItemToSeries(matchingId, USER, {
			metadata: { director: "Christopher Nolan" },
		});
		await addItemToSeries(nonMatchingId, USER, {
			metadata: { director: "Steven Spielberg" },
		});

		const result = await runSeriesQuery({ titleQuery: "nolan" }, USER);

		expect(result.items).toHaveLength(1);
		expect(result.items[0].name).toBe("The Dark Knight");
	});

	it("matches on developer in item metadata", async () => {
		const matchingId = await makeSeries({ name: "Action RPGs" });
		const nonMatchingId = await makeSeries({ name: "Platform Games" });
		await addItemToSeries(matchingId, USER, {
			metadata: { developer: "FromSoftware" },
		});
		await addItemToSeries(nonMatchingId, USER, {
			metadata: { developer: "Nintendo" },
		});

		const result = await runSeriesQuery({ titleQuery: "fromsoftware" }, USER);

		expect(result.items).toHaveLength(1);
		expect(result.items[0].name).toBe("Action RPGs");
	});

	it("does not return the same series multiple times when several items match", async () => {
		const seriesId = await makeSeries({ name: "Prolific Author Series" });
		await addItemToSeries(seriesId, USER, {
			metadata: { author: "Brandon Sanderson" },
		});
		await addItemToSeries(seriesId, USER, {
			metadata: { author: "Brandon Sanderson" },
		});

		const result = await runSeriesQuery({ titleQuery: "sanderson" }, USER);

		expect(result.items).toHaveLength(1);
	});

	it("does not match items belonging to a different user's series", async () => {
		const seriesId = await makeSeries({ name: "My Series" });
		await addItemToSeries(seriesId, "other-user", {
			metadata: { author: "Brandon Sanderson" },
		});

		const result = await runSeriesQuery({ titleQuery: "sanderson" }, USER);

		expect(result.items).toHaveLength(0);
	});
});

// ---------------------------------------------------------------------------
// syncSeriesStatus
// ---------------------------------------------------------------------------

describe("syncSeriesStatus", () => {
	it("derives WAITING_FOR_RELEASE once synced into that status, then the on-hold item's own next-item state once it leaves", async () => {
		const seriesId = await makeSeries();
		const droppedItemId = await insertMediaItem({
			userId: USER,
			type: MediaItemType.BOOK,
			seriesId,
			status: MediaItemStatus.DROPPED,
		});
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.BOOK,
			seriesId,
			status: MediaItemStatus.WAITING_FOR_NEXT_RELEASE,
		});

		await syncSeriesStatus(seriesId, USER);
		const waitingResult = await runSeriesQuery({}, USER);
		expect(waitingResult.items[0].nextItemStatus).toBe(
			NextItemStatus.WAITING_FOR_RELEASE,
		);

		await testDb
			.update(mediaItems)
			.set({ status: MediaItemStatus.ON_HOLD })
			.where(eq(mediaItems.id, droppedItemId));
		await syncSeriesStatus(seriesId, USER);

		const [onHold] = await testDb
			.select({ status: series.status })
			.from(series)
			.where(eq(series.id, seriesId));
		expect(onHold?.status).toBe(MediaItemStatus.ON_HOLD);

		const onHoldResult = await runSeriesQuery({}, USER);
		expect(onHoldResult.items[0].nextItemStatus).toBeNull();
	});

	it("keeps deriving PURCHASED for an already-purchased next item even as the series status changes around it", async () => {
		const seriesId = await makeSeries({ name: "Test Series" });
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.BOOK,
			seriesId,
			status: MediaItemStatus.IN_PROGRESS,
		});
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.BOOK,
			seriesId,
			status: MediaItemStatus.BACKLOG,
			purchaseStatus: PurchaseStatus.PURCHASED,
		});

		await syncSeriesStatus(seriesId, USER);

		const [row] = await testDb
			.select({ status: series.status })
			.from(series)
			.where(eq(series.id, seriesId));
		expect(row?.status).toBe(MediaItemStatus.IN_PROGRESS);

		const result = await runSeriesQuery({}, USER);
		expect(result.items[0].nextItemStatus).toBe(NextItemStatus.PURCHASED);
	});

	it("leaves the series at its current status instead of completing it when allowCompleting is false", async () => {
		const seriesId = await makeSeries({
			name: "In Progress Series",
			status: MediaItemStatus.IN_PROGRESS,
		});
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.BOOK,
			seriesId,
			status: MediaItemStatus.COMPLETED,
		});

		await syncSeriesStatus(seriesId, USER, { allowCompleting: false });

		const [row] = await testDb
			.select({ status: series.status })
			.from(series)
			.where(eq(series.id, seriesId));
		expect(row?.status).toBe(MediaItemStatus.IN_PROGRESS);
	});

	it("still completes the series when allowCompleting is false but it is already Completed", async () => {
		const seriesId = await makeSeries({ status: MediaItemStatus.COMPLETED });
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.BOOK,
			seriesId,
			status: MediaItemStatus.COMPLETED,
		});
		await patchSeries(seriesId, { rating: "3.0" });

		await syncSeriesStatus(seriesId, USER, { allowCompleting: false });

		const [row] = await testDb
			.select({ status: series.status, rating: series.rating })
			.from(series)
			.where(eq(series.id, seriesId));
		expect(row?.status).toBe(MediaItemStatus.COMPLETED);
	});

	it("leaves an On Hold series unchanged instead of inferring IN_PROGRESS from done+BACKLOG items", async () => {
		const seriesId = await makeSeries({
			name: "Paused Trilogy",
			status: MediaItemStatus.ON_HOLD,
		});
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.BOOK,
			seriesId,
			status: MediaItemStatus.COMPLETED,
		});
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.BOOK,
			seriesId,
			status: MediaItemStatus.BACKLOG,
		});

		await syncSeriesStatus(seriesId, USER);

		const [row] = await testDb
			.select({ status: series.status })
			.from(series)
			.where(eq(series.id, seriesId));
		expect(row?.status).toBe(MediaItemStatus.ON_HOLD);
	});

	it("leaves a Waiting-for-next-release Ongoing series unchanged instead of silently completing it", async () => {
		const seriesId = await makeSeries({
			name: "Waiting Trilogy",
			status: MediaItemStatus.WAITING_FOR_NEXT_RELEASE,
		});
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.BOOK,
			seriesId,
			status: MediaItemStatus.COMPLETED,
		});
		await patchSeries(seriesId, { isOngoing: true });

		await syncSeriesStatus(seriesId, USER);

		const [row] = await testDb
			.select({ status: series.status })
			.from(series)
			.where(eq(series.id, seriesId));
		expect(row?.status).toBe(MediaItemStatus.WAITING_FOR_NEXT_RELEASE);
	});

	it("completes a Waiting-for-next-release series once it's no longer marked Ongoing", async () => {
		const seriesId = await makeSeries({
			name: "Waiting Trilogy",
			status: MediaItemStatus.WAITING_FOR_NEXT_RELEASE,
		});
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.BOOK,
			seriesId,
			status: MediaItemStatus.COMPLETED,
		});

		await syncSeriesStatus(seriesId, USER);

		const [row] = await testDb
			.select({ status: series.status })
			.from(series)
			.where(eq(series.id, seriesId));
		expect(row?.status).toBe(MediaItemStatus.COMPLETED);
	});

	it("stamps statusChangedAt when the series cascades to Dropped because its last active item dropped", async () => {
		const seriesId = await makeSeries({ name: "Abandoned Trilogy" });
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.BOOK,
			seriesId,
			status: MediaItemStatus.DROPPED,
		});

		await syncSeriesStatus(seriesId, USER);

		const [row] = await testDb
			.select({
				status: series.status,
				statusChangedAt: series.statusChangedAt,
			})
			.from(series)
			.where(eq(series.id, seriesId));
		expect(row?.status).toBe(MediaItemStatus.DROPPED);
		expect(row?.statusChangedAt).not.toBeNull();
	});

	it("leaves statusChangedAt untouched when syncing does not actually change the series status", async () => {
		const seriesId = await makeSeries({ name: "Steady Trilogy" });
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.BOOK,
			seriesId,
			status: MediaItemStatus.IN_PROGRESS,
		});
		await syncSeriesStatus(seriesId, USER);
		const [stamped] = await testDb
			.select({ statusChangedAt: series.statusChangedAt })
			.from(series)
			.where(eq(series.id, seriesId));

		await syncSeriesStatus(seriesId, USER);

		const [row] = await testDb
			.select({ statusChangedAt: series.statusChangedAt })
			.from(series)
			.where(eq(series.id, seriesId));
		expect(row?.statusChangedAt).toBe(stamped?.statusChangedAt);
	});
});

// ---------------------------------------------------------------------------
// syncSeriesStatusWithCompletionConfirmation
// ---------------------------------------------------------------------------

describe("syncSeriesStatusWithCompletionConfirmation", () => {
	it("returns a confirmation and leaves the series status untouched when the item newly completing would finish an Ongoing series", async () => {
		const seriesId = await makeSeries({ name: "Ongoing Trilogy" });
		await patchSeries(seriesId, { isOngoing: true });
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.BOOK,
			seriesId,
			status: MediaItemStatus.COMPLETED,
		});
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.BOOK,
			seriesId,
			status: MediaItemStatus.COMPLETED,
		});

		const confirmation = await syncSeriesStatusWithCompletionConfirmation(
			seriesId,
			USER,
			true,
		);

		expect(confirmation).toEqual({ seriesId, seriesName: "Ongoing Trilogy" });
		const [row] = await testDb
			.select({ status: series.status })
			.from(series)
			.where(eq(series.id, seriesId));
		expect(row?.status).toBe(MediaItemStatus.BACKLOG);
	});

	it("completes the series normally with no confirmation when the series is already marked Complete", async () => {
		const seriesId = await makeSeries();
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.BOOK,
			seriesId,
			status: MediaItemStatus.COMPLETED,
		});

		const confirmation = await syncSeriesStatusWithCompletionConfirmation(
			seriesId,
			USER,
			true,
		);

		expect(confirmation).toBeNull();
		const [row] = await testDb
			.select({ status: series.status })
			.from(series)
			.where(eq(series.id, seriesId));
		expect(row?.status).toBe(MediaItemStatus.COMPLETED);
	});

	it("syncs normally with no confirmation when the item wasn't newly completing", async () => {
		const seriesId = await makeSeries();
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.BOOK,
			seriesId,
			status: MediaItemStatus.COMPLETED,
		});

		const confirmation = await syncSeriesStatusWithCompletionConfirmation(
			seriesId,
			USER,
			false,
		);

		expect(confirmation).toBeNull();
		const [row] = await testDb
			.select({ status: series.status })
			.from(series)
			.where(eq(series.id, seriesId));
		expect(row?.status).toBe(MediaItemStatus.COMPLETED);
	});
});
