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
vi.mock("#/features/mediaItemSearch/api/hardcover", () => ({
	search: vi.fn().mockResolvedValue([]),
	fetchSeriesInfo: vi.fn().mockResolvedValue(null),
	fetchCreatorBio: vi.fn().mockResolvedValue(null),
}));
vi.mock("#/features/mediaItemSearch/api/tmdb", () => ({
	search: vi.fn().mockResolvedValue([]),
	fetchMovieDetails: vi.fn().mockResolvedValue({}),
	fetchTvShowDetails: vi.fn().mockResolvedValue({}),
	fetchCreatorBio: vi.fn().mockResolvedValue(null),
}));
vi.mock("#/features/mediaItemSearch/api/itunes", () => ({
	searchPodcasts: vi.fn().mockResolvedValue([]),
	fetchPodcastChannelInfo: vi.fn().mockResolvedValue(null),
}));
vi.mock("#/features/mediaItemSearch/api/igdb", () => ({
	search: vi.fn().mockResolvedValue([]),
}));

import * as tmdb from "#/features/mediaItemSearch/api/tmdb";
import type { ExternalSearchResult } from "#/features/mediaItemSearch/api/types";
import { MediaItemStatus, MediaItemType } from "#/lib/enums";
import { insertMediaItem, truncateAll } from "#/tests/integration/helpers";
import { performMediaSearch } from "../mediaItemSearch.server";

const USER_A = "user-a";
const USER_B = "user-b";

const DUNE_RESULT: ExternalSearchResult = {
	externalId: "tmdb-438631",
	externalSource: "tmdb",
	type: MediaItemType.MOVIE,
	title: "Dune",
	metadata: {},
};

beforeEach(async () => {
	await truncateAll();
	vi.mocked(tmdb.search).mockResolvedValue([DUNE_RESULT]);
});

describe("performMediaSearch library exclusion", () => {
	// The read half of the shared-metadata bug: the old query had no userId
	// filter at all, so another user's row could exclude a result that isn't
	// actually in the caller's own library.
	it("does not exclude a result another user owns", async () => {
		await insertMediaItem({
			userId: USER_B,
			type: MediaItemType.MOVIE,
			externalId: DUNE_RESULT.externalId,
			externalSource: DUNE_RESULT.externalSource,
		});

		const results = await performMediaSearch(
			USER_A,
			"dune",
			MediaItemType.MOVIE,
		);

		expect(results).toHaveLength(1);
	});

	it("excludes a result the caller already owns", async () => {
		await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.MOVIE,
			externalId: DUNE_RESULT.externalId,
			externalSource: DUNE_RESULT.externalSource,
			status: MediaItemStatus.IN_PROGRESS,
		});

		const results = await performMediaSearch(
			USER_A,
			"dune",
			MediaItemType.MOVIE,
		);

		expect(results).toEqual([]);
	});

	it("excludes the item only for the user who owns it, not for a user who doesn't", async () => {
		await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.MOVIE,
			externalId: DUNE_RESULT.externalId,
			externalSource: DUNE_RESULT.externalSource,
			status: MediaItemStatus.IN_PROGRESS,
		});

		const forA = await performMediaSearch(USER_A, "dune", MediaItemType.MOVIE);
		const forB = await performMediaSearch(USER_B, "dune", MediaItemType.MOVIE);

		expect(forA).toEqual([]);
		expect(forB).toHaveLength(1);
	});

	it("passes unmatched results through unchanged", async () => {
		const [result] = await performMediaSearch(
			USER_A,
			"dune",
			MediaItemType.MOVIE,
		);
		expect(result).toEqual(DUNE_RESULT);
	});

	it("matches on externalSource as well as externalId", async () => {
		// Same externalId, different provider — must not cross-exclude.
		await insertMediaItem({
			userId: USER_A,
			type: MediaItemType.VIDEO_GAME,
			externalId: DUNE_RESULT.externalId,
			externalSource: "igdb",
		});

		const results = await performMediaSearch(
			USER_A,
			"dune",
			MediaItemType.MOVIE,
		);

		expect(results).toHaveLength(1);
	});
});
