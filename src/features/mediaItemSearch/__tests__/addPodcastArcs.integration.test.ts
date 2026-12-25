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
vi.mock("#/features/mediaItemSearch/api/itunes", () => ({
	fetchPodcastChannelInfo: vi.fn().mockResolvedValue(null),
	fetchPodcastEpisodes: vi.fn().mockResolvedValue([]),
	searchPodcasts: vi.fn().mockResolvedValue([]),
}));

import { count, eq } from "drizzle-orm";
import {
	creators,
	mediaItemCreators,
	mediaItems,
	series,
} from "#/database/schema";
import { testDb } from "#/tests/integration/db";
import { truncateAll } from "#/tests/integration/helpers";
import { handleAddPodcastArcs } from "../mediaItemSearch.server";

const USER = "test-user";

const BASE_INPUT = {
	podcastTitle: "Hardcore History",
	creator: "Dan Carlin",
	arcs: [
		{
			arcTitle: "Show 70",
			episodeGuids: ["guid-70"],
			episodeNumbers: [70],
			episodeTitles: ["Show 70"],
		},
		{
			arcTitle: "Show 71",
			episodeGuids: ["guid-71"],
			episodeNumbers: [71],
			episodeTitles: ["Show 71"],
		},
		{
			arcTitle: "Show 72",
			episodeGuids: ["guid-72"],
			episodeNumbers: [72],
			episodeTitles: ["Show 72"],
		},
	],
};

beforeEach(() => truncateAll());

describe("handleAddPodcastArcs", () => {
	it("creates one series, one creator, and one item per arc, all backlog", async () => {
		const result = await handleAddPodcastArcs(BASE_INPUT, USER);

		expect(result.mediaItemIds).toHaveLength(3);

		const [seriesCount] = await testDb.select({ count: count() }).from(series);
		const [creatorCount] = await testDb
			.select({ count: count() })
			.from(creators);
		const items = await testDb
			.select({ status: mediaItems.status, seriesId: mediaItems.seriesId })
			.from(mediaItems);

		expect(seriesCount?.count).toBe(1);
		expect(creatorCount?.count).toBe(1);
		expect(items).toHaveLength(3);
		for (const item of items) {
			expect(item.status).toBe("backlog");
			expect(item.seriesId).toBe(result.seriesId);
		}
	});

	it("links every created arc to the shared creator via media_item_creators", async () => {
		const result = await handleAddPodcastArcs(BASE_INPUT, USER);

		const links = await testDb.select().from(mediaItemCreators);
		expect(links).toHaveLength(3);
		const linkedItemIds = links.map((link) => link.mediaItemId).sort();
		expect(linkedItemIds).toEqual([...result.mediaItemIds].sort());
	});

	it("stores each arc's own episode numbers and titles in its item's metadata", async () => {
		const result = await handleAddPodcastArcs(BASE_INPUT, USER);

		const items = await testDb
			.select({ id: mediaItems.id, metadata: mediaItems.metadata })
			.from(mediaItems);
		const metadataByItemId = new Map(
			items.map((item) => [item.id, item.metadata]),
		);

		expect(
			(
				metadataByItemId.get(result.mediaItemIds[0]) as {
					episodeNumbers: number[];
				}
			).episodeNumbers,
		).toEqual([70]);
		expect(
			(
				metadataByItemId.get(result.mediaItemIds[1]) as {
					episodeTitles: string[];
				}
			).episodeTitles,
		).toEqual(["Show 71"]);
	});

	it("does not duplicate an arc whose episode GUIDs already exist, while still creating new ones in the same call", async () => {
		await handleAddPodcastArcs(
			{ ...BASE_INPUT, arcs: [BASE_INPUT.arcs[0]] },
			USER,
		);

		await handleAddPodcastArcs(BASE_INPUT, USER);

		const [itemCount] = await testDb
			.select({ count: count() })
			.from(mediaItems);
		expect(itemCount?.count).toBe(3);

		const [seriesRow] = await testDb.select({ id: series.id }).from(series);
		const items = await testDb
			.select({ seriesId: mediaItems.seriesId })
			.from(mediaItems)
			.where(eq(mediaItems.seriesId, seriesRow?.id ?? -1));
		expect(items).toHaveLength(3);
	});
});
