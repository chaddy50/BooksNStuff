import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TooltipProvider } from "#/components/ui/tooltip";
import { SeriesDetailsHeader } from "#/features/screens/seriesDetails/components/SeriesDetailsHeader";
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

vi.mock("@tanstack/react-router", () => ({
	Link: ({ children, to }: { children: React.ReactNode; to: string }) => (
		<a href={to}>{children}</a>
	),
}));

let capturedEditSeriesDialogProps: {
	onRequestDelete: () => void;
	isDeleting: boolean;
} | null = null;

vi.mock("#/features/screens/seriesDetails/components/EditSeriesDialog", () => ({
	EditSeriesDialog: (props: {
		onRequestDelete: () => void;
		isDeleting: boolean;
	}) => {
		capturedEditSeriesDialogProps = props;
		return (
			<div
				data-testid="edit-series-dialog"
				data-is-deleting={props.isDeleting}
			/>
		);
	},
}));

vi.mock("#/components/SeriesCoverMosaic", () => ({
	SeriesCoverMosaic: ({
		coverImageUrls,
	}: {
		coverImageUrls: (string | null)[];
	}) => (
		<div
			data-testid="series-cover-mosaic"
			data-cover-count={coverImageUrls.length}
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

function renderHeader(
	overrides: Partial<SeriesDetails> = {},
	headerProps: { onRequestDelete?: () => void; isDeleting?: boolean } = {},
) {
	const { onRequestDelete = vi.fn(), isDeleting = false } = headerProps;
	return render(
		<TooltipProvider>
			<SeriesDetailsHeader
				seriesDetails={buildSeriesDetails(overrides)}
				onRequestDelete={onRequestDelete}
				isDeleting={isDeleting}
			/>
		</TooltipProvider>,
	);
}

afterEach(cleanup);

describe("SeriesDetailsHeader", () => {
	it("renders the series name, type badge, and completion badge", () => {
		renderHeader({ isComplete: true });

		expect(
			screen.getByRole("heading", { name: "The Dark Tower" }),
		).toBeInTheDocument();
		expect(screen.getByTestId("type-badge")).toBeInTheDocument();
		expect(screen.getByText("seriesDetails.complete")).toBeInTheDocument();
	});

	it("passes the cover mosaic at most 4 item cover urls", () => {
		renderHeader({
			items: [makeItem({ id: 1 }), makeItem({ id: 2 }), makeItem({ id: 3 })],
		});

		expect(screen.getByTestId("series-cover-mosaic")).toHaveAttribute(
			"data-cover-count",
			"3",
		);
	});

	it("renders the shared creator as a link when every item shares one creator", () => {
		renderHeader({
			items: [
				makeItem({ creatorId: 7, creatorName: "Stephen King" }),
				makeItem({ id: 2, creatorId: 7, creatorName: "Stephen King" }),
			],
		});

		expect(screen.getByRole("link", { name: "Stephen King" })).toHaveAttribute(
			"href",
			"/creator/$creatorId",
		);
	});

	it("renders no creator link when items don't share one creator", () => {
		renderHeader({
			items: [
				makeItem({ creatorId: 7, creatorName: "Stephen King" }),
				makeItem({ id: 2, creatorId: 8, creatorName: "Someone Else" }),
			],
		});

		expect(screen.queryByRole("link")).not.toBeInTheDocument();
	});

	it("shows rating stars when status is done", () => {
		renderHeader({ status: MediaItemStatus.COMPLETED, rating: 3.6 });

		expect(screen.getByTestId("rating-stars")).toBeInTheDocument();
	});

	it("hides rating stars when status isn't done", () => {
		renderHeader({ status: MediaItemStatus.BACKLOG });

		expect(screen.queryByTestId("rating-stars")).not.toBeInTheDocument();
	});

	it("renders rating stars as a direct sibling of the caption line, not the identity column", () => {
		renderHeader({
			status: MediaItemStatus.COMPLETED,
			isComplete: false,
			nextItemStatus: "available",
			rating: 3.6,
		});

		const ratingStars = screen.getByTestId("rating-stars");
		const captionLine = screen.getByText(
			/seriesDetails\.nextItemCaption/,
		).parentElement;

		expect(ratingStars.parentElement).toBe(captionLine?.parentElement);
	});

	it("hides the status heading for backlog", () => {
		renderHeader({ status: MediaItemStatus.BACKLOG });

		expect(screen.queryByText("status.backlog")).not.toBeInTheDocument();
	});

	it("shows the status heading for any non-backlog status", () => {
		renderHeader({ status: MediaItemStatus.IN_PROGRESS });

		expect(
			screen.getByRole("heading", { name: "status.in_progress" }),
		).toBeInTheDocument();
	});

	it("renders no select and no action button other than the edit trigger", () => {
		renderHeader();

		expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
		expect(screen.queryByRole("button")).not.toBeInTheDocument();
	});

	it("renders the edit dialog trigger", () => {
		renderHeader();

		expect(screen.getByTestId("edit-series-dialog")).toBeInTheDocument();
	});

	it("forwards onRequestDelete and isDeleting to the edit dialog", () => {
		const onRequestDelete = vi.fn();
		renderHeader({}, { onRequestDelete, isDeleting: true });

		expect(screen.getByTestId("edit-series-dialog")).toHaveAttribute(
			"data-is-deleting",
			"true",
		);

		capturedEditSeriesDialogProps?.onRequestDelete();
		expect(onRequestDelete).toHaveBeenCalled();
	});
});
