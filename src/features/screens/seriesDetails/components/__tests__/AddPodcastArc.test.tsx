import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AddPodcastArc } from "#/features/screens/seriesDetails/components/AddPodcastArc";
import type { SeriesItem } from "#/features/screens/seriesDetails/seriesDetails";
import { MediaItemStatus, MediaItemType, PurchaseStatus } from "#/lib/enums";

vi.mock("react-i18next", () => ({
	useTranslation: () => ({ t: (key: string) => key }),
}));

const routerInvalidate = vi.fn();
vi.mock("@tanstack/react-router", () => ({
	useRouter: () => ({ invalidate: routerInvalidate }),
}));

const podcastArcPickerProps = vi.fn();
vi.mock(
	"#/features/mediaItemSearch/components/podcastArcPicker/PodcastArcPickerDialog",
	() => ({
		PodcastArcPickerDialog: (props: Record<string, unknown>) => {
			podcastArcPickerProps(props);
			return props.isOpen ? <div data-testid="podcast-arc-picker" /> : null;
		},
	}),
);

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

const PODCAST_ITEM = makeItem({
	coverImageUrl: "https://example.com/cover.jpg",
	creatorName: "Dan Carlin",
	metadata: { feedUrl: "https://example.com/feed.xml", genres: ["History"] },
});

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

describe("AddPodcastArc", () => {
	it("renders nothing for a non-podcast series", () => {
		const { container } = render(
			<AddPodcastArc
				seriesType={MediaItemType.BOOK}
				seriesName="Hardcore History"
				items={[PODCAST_ITEM]}
			/>,
		);

		expect(container).toBeEmptyDOMElement();
	});

	it("renders nothing for a podcast series with no feed URL on any item", () => {
		const { container } = render(
			<AddPodcastArc
				seriesType={MediaItemType.PODCAST}
				seriesName="Hardcore History"
				items={[makeItem({ metadata: {} })]}
			/>,
		);

		expect(container).toBeEmptyDOMElement();
	});

	it('renders the same "Not in Your Library" heading and "Search for Items" button as other series types', () => {
		render(
			<AddPodcastArc
				seriesType={MediaItemType.PODCAST}
				seriesName="Hardcore History"
				items={[PODCAST_ITEM]}
			/>,
		);

		expect(
			screen.getByRole("heading", { name: "seriesDetails.missingItems" }),
		).toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: "seriesDetails.searchForItems" }),
		).toBeInTheDocument();
	});

	it("opens the picker seeded from the series name and the derived feed/cover/creator/genres", () => {
		render(
			<AddPodcastArc
				seriesType={MediaItemType.PODCAST}
				seriesName="Hardcore History"
				items={[PODCAST_ITEM]}
			/>,
		);

		fireEvent.click(
			screen.getByRole("button", { name: "seriesDetails.searchForItems" }),
		);

		expect(podcastArcPickerProps).toHaveBeenLastCalledWith(
			expect.objectContaining({
				mode: "add",
				isOpen: true,
				podcast: expect.objectContaining({
					title: "Hardcore History",
					coverImageUrl: "https://example.com/cover.jpg",
					metadata: {
						feedUrl: "https://example.com/feed.xml",
						creator: "Dan Carlin",
						genres: ["History"],
					},
				}),
			}),
		);
	});

	it("invalidates the route when the picker reports arcs were created", () => {
		render(
			<AddPodcastArc
				seriesType={MediaItemType.PODCAST}
				seriesName="Hardcore History"
				items={[PODCAST_ITEM]}
			/>,
		);

		fireEvent.click(
			screen.getByRole("button", { name: "seriesDetails.searchForItems" }),
		);
		const lastCallProps = podcastArcPickerProps.mock.calls[
			podcastArcPickerProps.mock.calls.length - 1
		][0] as { onArcsCreated: () => void };
		lastCallProps.onArcsCreated();

		expect(routerInvalidate).toHaveBeenCalledTimes(1);
	});
});
