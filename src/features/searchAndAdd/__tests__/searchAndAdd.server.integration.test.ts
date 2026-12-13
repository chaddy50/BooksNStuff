import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("#/database/index", async () => {
	const { testDb } = await import("#/tests/integration/db");
	return { db: testDb };
});

import { MediaItemStatus, MediaItemType } from "#/lib/enums";
import {
	insertCreator,
	insertMediaItem,
	insertSeries,
	insertView,
	truncateAll,
} from "#/tests/integration/helpers";
import { searchLibraryResults } from "../searchAndAdd.server";

const USER = "test-user";
const OTHER_USER = "other-user";

beforeEach(() => truncateAll());

describe("searchLibraryResults", () => {
	it("returns only the logged-in user's matches across every kind, best match first", async () => {
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.TV_SHOW,
			title: "Severance",
		});
		await insertSeries({
			userId: USER,
			type: MediaItemType.BOOK,
			name: "Severance Chronicles",
		});
		await insertCreator({ userId: USER, name: "Severance Fan Club" });
		await insertView({ userId: USER, name: "Severance Watchlist" });

		await insertMediaItem({
			userId: OTHER_USER,
			type: MediaItemType.TV_SHOW,
			title: "Severance",
		});
		await insertSeries({
			userId: OTHER_USER,
			type: MediaItemType.BOOK,
			name: "Severance Chronicles",
		});
		await insertCreator({ userId: OTHER_USER, name: "Severance Fan Club" });
		await insertView({ userId: OTHER_USER, name: "Severance Watchlist" });

		const { results, hasMore } = await searchLibraryResults("severance", USER);

		expect(results).toHaveLength(4);
		expect(hasMore).toBe(false);
		expect(results[0]).toMatchObject({ kind: "title", title: "Severance" });
		expect(
			results.every((result) =>
				[
					"Severance",
					"Severance Chronicles",
					"Severance Fan Club",
					"Severance Watchlist",
				].includes("title" in result ? result.title : result.name),
			),
		).toBe(true);
	});

	it("returns an empty array for a blank query", async () => {
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.BOOK,
			title: "Dune",
		});

		const { results } = await searchLibraryResults("   ", USER);

		expect(results).toEqual([]);
	});

	it("derives a creator's role and item count from their linked media items", async () => {
		const creatorId = await insertCreator({
			userId: USER,
			name: "Denis Villeneuve",
		});
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.MOVIE,
			title: "Dune",
			creatorId,
		});
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.MOVIE,
			title: "Dune: Part Two",
			creatorId,
		});

		const { results } = await searchLibraryResults("villeneuve", USER);

		expect(results).toHaveLength(1);
		expect(results[0]).toMatchObject({
			kind: "creator",
			name: "Denis Villeneuve",
			role: "director",
			itemCount: 2,
		});
	});

	it("reports hasMore when more matches exist than the default cap, and clears it once expanded", async () => {
		for (let index = 0; index < 5; index++) {
			await insertMediaItem({
				userId: USER,
				type: MediaItemType.MOVIE,
				title: `Severance Episode ${index}`,
			});
		}
		for (let index = 0; index < 3; index++) {
			await insertSeries({
				userId: USER,
				type: MediaItemType.BOOK,
				name: `Severance Series ${index}`,
			});
		}

		const defaultSearch = await searchLibraryResults("severance", USER);
		expect(defaultSearch.results).toHaveLength(6);
		expect(defaultSearch.hasMore).toBe(true);

		const expandedSearch = await searchLibraryResults(
			"severance",
			USER,
			"all",
			true,
		);
		expect(expandedSearch.results).toHaveLength(8);
		expect(expandedSearch.hasMore).toBe(false);
	});

	it("filters titles and series to the given type and excludes creators and saved views entirely", async () => {
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.BOOK,
			title: "Severance Novelization",
		});
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.TV_SHOW,
			title: "Severance",
		});
		await insertSeries({
			userId: USER,
			type: MediaItemType.BOOK,
			name: "Severance Chronicles",
		});
		await insertCreator({ userId: USER, name: "Severance Fan Club" });
		await insertView({ userId: USER, name: "Severance Watchlist" });

		const { results } = await searchLibraryResults(
			"severance",
			USER,
			MediaItemType.BOOK,
		);

		expect(results).toHaveLength(2);
		expect(
			results.every((result) =>
				result.kind === "title" ? result.type === MediaItemType.BOOK : true,
			),
		).toBe(true);
		expect(results.some((result) => result.kind === "creator")).toBe(false);
		expect(results.some((result) => result.kind === "view")).toBe(false);
	});

	it("carries the creator name, release date, series name, and book number through on title results", async () => {
		const creatorId = await insertCreator({
			userId: USER,
			name: "Frank Herbert",
		});
		const seriesId = await insertSeries({
			userId: USER,
			type: MediaItemType.BOOK,
			name: "Dune Chronicles",
		});
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.BOOK,
			title: "Severance Dunes",
			creatorId,
			seriesId,
			releaseDate: "1965-08-01",
			metadata: { seriesBookNumber: "1" },
		});

		const { results } = await searchLibraryResults("severance", USER);

		// "Dune Chronicles" also surfaces as its own series match here, since the
		// series query treats a member item's matching title as a series match too.
		const titleResult = results.find((result) => result.kind === "title");
		expect(titleResult).toMatchObject({
			kind: "title",
			creatorName: "Frank Herbert",
			seriesName: "Dune Chronicles",
			seriesBookNumber: "1",
			releaseDate: "1965-08-01",
		});
	});

	it("carries the type, status, and shared creator name through on series results", async () => {
		const creatorId = await insertCreator({
			userId: USER,
			name: "Frank Herbert",
		});
		const seriesId = await insertSeries({
			userId: USER,
			type: MediaItemType.BOOK,
			name: "Severance Chronicles",
			status: MediaItemStatus.IN_PROGRESS,
		});
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.BOOK,
			seriesId,
			creatorId,
		});

		const { results } = await searchLibraryResults("severance", USER);

		const seriesResult = results.find((result) => result.kind === "series");
		expect(seriesResult).toMatchObject({
			kind: "series",
			type: MediaItemType.BOOK,
			status: MediaItemStatus.IN_PROGRESS,
			creatorName: "Frank Herbert",
		});
	});
});
