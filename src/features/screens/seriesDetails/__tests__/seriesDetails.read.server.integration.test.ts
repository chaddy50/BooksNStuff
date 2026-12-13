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

import { isNotFound } from "@tanstack/react-router";

import { MediaItemType } from "#/lib/enums";
import {
	insertCreator,
	insertMediaItem,
	insertMediaItemCreator,
	insertSeries,
	truncateAll,
} from "#/tests/integration/helpers";
import { getSeriesDetailsForUser } from "../seriesDetails.read.server";

const USER = "test-user";

beforeEach(() => truncateAll());

describe("getSeriesDetailsForUser", () => {
	it("orders podcast episodes by episodeNumbers when seriesBookNumber is absent, even if releaseDate is out of order", async () => {
		const seriesId = await insertSeries({
			userId: USER,
			name: "Podcast Arcs",
			type: MediaItemType.PODCAST,
		});
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.PODCAST,
			seriesId,
			title: "Episode 2",
			releaseDate: "2026-01-01",
			metadata: { episodeNumbers: [2] },
		});
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.PODCAST,
			seriesId,
			title: "Episode 1",
			releaseDate: "2026-02-01",
			metadata: { episodeNumbers: [1] },
		});

		const result = await getSeriesDetailsForUser(seriesId, USER);

		expect(result.items.map((item) => item.title)).toEqual([
			"Episode 1",
			"Episode 2",
		]);
	});

	it("raises a router not-found error when the series does not exist, rather than a generic error", async () => {
		await expect(getSeriesDetailsForUser(999, USER)).rejects.toSatisfy(
			isNotFound,
		);
	});

	it("attaches every linked creator to each item, in credited order", async () => {
		const seriesId = await insertSeries({
			userId: USER,
			name: "The Two Noble Kinsmen",
			type: MediaItemType.BOOK,
		});
		const fletcher = await insertCreator({
			userId: USER,
			name: "John Fletcher",
		});
		const shakespeare = await insertCreator({
			userId: USER,
			name: "William Shakespeare",
		});
		const itemId = await insertMediaItem({
			userId: USER,
			type: MediaItemType.BOOK,
			seriesId,
			title: "Act One",
		});
		await insertMediaItemCreator({ mediaItemId: itemId, creatorId: fletcher });
		await insertMediaItemCreator({
			mediaItemId: itemId,
			creatorId: shakespeare,
			position: 1,
		});

		const result = await getSeriesDetailsForUser(seriesId, USER);

		expect(result.items[0]?.creators).toEqual([
			{ id: fletcher, name: "John Fletcher" },
			{ id: shakespeare, name: "William Shakespeare" },
		]);
	});

	it("attaches an empty creators list to an item with no linked creator", async () => {
		const seriesId = await insertSeries({
			userId: USER,
			name: "Solo Series",
			type: MediaItemType.BOOK,
		});
		await insertMediaItem({
			userId: USER,
			type: MediaItemType.BOOK,
			seriesId,
			title: "Book One",
		});

		const result = await getSeriesDetailsForUser(seriesId, USER);

		expect(result.items[0]?.creators).toEqual([]);
	});
});
