import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SeriesDetailsHeaderStatus } from "#/features/screens/seriesDetails/components/SeriesDetailsHeaderStatus";
import type {
	SeriesDetails,
	SeriesItem,
} from "#/features/screens/seriesDetails/seriesDetails";
import { MediaItemStatus, MediaItemType, PurchaseStatus } from "#/lib/enums";

vi.mock("react-i18next", () => ({
	useTranslation: () => ({
		t: (key: string, options?: Record<string, unknown>) =>
			options ? `${key}:${JSON.stringify(options)}` : key,
	}),
}));

function makeItem(overrides: Partial<SeriesItem> = {}): SeriesItem {
	return {
		id: 1,
		status: MediaItemStatus.BACKLOG,
		purchaseStatus: PurchaseStatus.NOT_PURCHASED,
		expectedReleaseDate: null,
		title: "Item",
		type: MediaItemType.BOOK,
		coverImageUrl: null,
		metadata: {},
		creatorId: null,
		creatorName: null,
		rating: 0,
		completedAt: null,
		progressPercent: null,
		...overrides,
	} as SeriesItem;
}

function buildSeriesDetails(
	overrides: Partial<SeriesDetails> = {},
): SeriesDetails {
	return {
		id: 12,
		name: "The Dark Tower",
		type: MediaItemType.BOOK,
		status: MediaItemStatus.BACKLOG,
		rating: 3.6,
		description: null,
		isComplete: false,
		nextItemStatus: null,
		items: [makeItem()],
		...overrides,
	} as SeriesDetails;
}

afterEach(cleanup);

describe("SeriesDetailsHeaderStatus", () => {
	it("hides the status heading for backlog", () => {
		render(
			<SeriesDetailsHeaderStatus
				seriesDetails={buildSeriesDetails({ status: MediaItemStatus.BACKLOG })}
			/>,
		);

		expect(screen.queryByText("status.backlog")).not.toBeInTheDocument();
	});

	it("shows the status heading for any non-backlog status", () => {
		render(
			<SeriesDetailsHeaderStatus
				seriesDetails={buildSeriesDetails({
					status: MediaItemStatus.IN_PROGRESS,
				})}
			/>,
		);

		expect(
			screen.getByRole("heading", { name: "status.in_progress" }),
		).toBeInTheDocument();
	});

	it("shows rating stars when status is done", () => {
		render(
			<SeriesDetailsHeaderStatus
				seriesDetails={buildSeriesDetails({
					status: MediaItemStatus.COMPLETED,
					rating: 3.6,
				})}
			/>,
		);

		expect(screen.getByTestId("rating-stars")).toBeInTheDocument();
	});

	it("hides rating stars when status isn't done", () => {
		render(
			<SeriesDetailsHeaderStatus
				seriesDetails={buildSeriesDetails({ status: MediaItemStatus.BACKLOG })}
			/>,
		);

		expect(screen.queryByTestId("rating-stars")).not.toBeInTheDocument();
	});
});
