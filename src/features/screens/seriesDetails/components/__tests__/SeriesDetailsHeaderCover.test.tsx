import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SeriesDetailsHeaderCover } from "#/features/screens/seriesDetails/components/SeriesDetailsHeaderCover";
import type { SeriesItem } from "#/features/screens/seriesDetails/seriesDetails";
import { MediaItemStatus, MediaItemType, PurchaseStatus } from "#/lib/enums";

vi.mock("#/components/SeriesCoverMosaic", () => ({
	SeriesCoverMosaic: ({
		coverImageUrls,
		isPodcast,
	}: {
		coverImageUrls: (string | null)[];
		isPodcast: boolean;
	}) => (
		<div
			data-testid="series-cover-mosaic"
			data-cover-count={coverImageUrls.length}
			data-is-podcast={isPodcast}
		/>
	),
}));

function makeItem(overrides: Partial<SeriesItem> = {}): SeriesItem {
	return {
		id: 1,
		status: MediaItemStatus.BACKLOG,
		purchaseStatus: PurchaseStatus.NOT_PURCHASED,
		expectedReleaseDate: null,
		title: "Item",
		type: MediaItemType.BOOK,
		coverImageUrl: "a.jpg",
		metadata: {},
		creatorId: null,
		creatorName: null,
		rating: 0,
		completedAt: null,
		progressPercent: null,
		...overrides,
	} as SeriesItem;
}

afterEach(cleanup);

describe("SeriesDetailsHeaderCover", () => {
	it("passes the items' cover urls and podcast flag through to the mosaic", () => {
		render(
			<SeriesDetailsHeaderCover
				items={[makeItem({ id: 1 }), makeItem({ id: 2 })]}
				type={MediaItemType.PODCAST}
			/>,
		);

		const mosaic = screen.getByTestId("series-cover-mosaic");
		expect(mosaic).toHaveAttribute("data-cover-count", "2");
		expect(mosaic).toHaveAttribute("data-is-podcast", "true");
	});

	it("marks non-podcast series as not a podcast", () => {
		render(
			<SeriesDetailsHeaderCover
				items={[makeItem()]}
				type={MediaItemType.BOOK}
			/>,
		);

		expect(screen.getByTestId("series-cover-mosaic")).toHaveAttribute(
			"data-is-podcast",
			"false",
		);
	});
});
