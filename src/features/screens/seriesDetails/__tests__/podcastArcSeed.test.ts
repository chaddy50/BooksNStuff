import { describe, expect, it } from "vitest";
import { findPodcastArcSeed } from "#/features/screens/seriesDetails/podcastArcSeed";
import type { SeriesItem } from "#/features/screens/seriesDetails/seriesDetails";
import { MediaItemStatus, MediaItemType, PurchaseStatus } from "#/lib/enums";

function makeItem(overrides: Partial<SeriesItem> = {}): SeriesItem {
	return {
		id: 1,
		status: MediaItemStatus.BACKLOG,
		purchaseStatus: PurchaseStatus.NOT_PURCHASED,
		expectedReleaseDate: null,
		title: "Item",
		type: MediaItemType.PODCAST,
		coverImageUrl: null,
		metadata: {},
		creatorId: null,
		creatorName: null,
		creators: [],
		rating: 0,
		completedAt: null,
		progressPercent: null,
		...overrides,
	} as SeriesItem;
}

describe("findPodcastArcSeed", () => {
	it("returns the feed URL, cover image, creator, and genres from the first item with a feed URL", () => {
		const items = [
			makeItem({
				id: 1,
				coverImageUrl: "https://example.com/cover.jpg",
				creatorName: "Dan Carlin",
				metadata: {
					feedUrl: "https://example.com/feed.xml",
					genres: ["History"],
				},
			}),
		];

		expect(findPodcastArcSeed(items)).toEqual({
			feedUrl: "https://example.com/feed.xml",
			coverImageUrl: "https://example.com/cover.jpg",
			creator: "Dan Carlin",
			genres: ["History"],
		});
	});

	it("skips earlier items that have no feed URL in their metadata", () => {
		const items = [
			makeItem({ id: 1, metadata: {} }),
			makeItem({
				id: 2,
				metadata: { feedUrl: "https://example.com/feed.xml" },
			}),
		];

		expect(findPodcastArcSeed(items)?.feedUrl).toBe(
			"https://example.com/feed.xml",
		);
	});

	it("returns null when no item has a feed URL", () => {
		const items = [makeItem({ metadata: {} })];

		expect(findPodcastArcSeed(items)).toBeNull();
	});

	it("returns null for an empty item list", () => {
		expect(findPodcastArcSeed([])).toBeNull();
	});
});
