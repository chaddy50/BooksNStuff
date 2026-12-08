import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("#/database/index", async () => {
	const { testDb } = await import("#/tests/integration/db");
	return { db: testDb };
});

import { MediaItemType } from "#/lib/enums";
import {
	insertCreator,
	insertMediaItem,
	insertSeries,
	insertView,
	truncateAll,
} from "#/tests/integration/helpers";
import { searchQuickSwitcherResults } from "../quickSwitcher.server";

const USER = "test-user";
const OTHER_USER = "other-user";

beforeEach(() => truncateAll());

describe("searchQuickSwitcherResults", () => {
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

		const { results, hasMore } = await searchQuickSwitcherResults(
			"severance",
			USER,
		);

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

		const { results } = await searchQuickSwitcherResults("   ", USER);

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

		const { results } = await searchQuickSwitcherResults("villeneuve", USER);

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

		const defaultSearch = await searchQuickSwitcherResults("severance", USER);
		expect(defaultSearch.results).toHaveLength(6);
		expect(defaultSearch.hasMore).toBe(true);

		const expandedSearch = await searchQuickSwitcherResults(
			"severance",
			USER,
			true,
		);
		expect(expandedSearch.results).toHaveLength(8);
		expect(expandedSearch.hasMore).toBe(false);
	});
});
