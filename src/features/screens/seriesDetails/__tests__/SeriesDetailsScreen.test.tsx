import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { SeriesDetailsScreen } from "#/features/screens/seriesDetails/SeriesDetailsScreen";
import { MediaItemType } from "#/lib/enums";

const seriesDetailsFixture = {
	id: 12,
	name: "Test Series",
	type: MediaItemType.BOOK,
	items: [],
};

const historyBack = vi.fn();

vi.mock("react-i18next", () => ({
	useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock("@tanstack/react-router", () => ({
	getRouteApi: () => ({ useLoaderData: () => seriesDetailsFixture }),
	useRouter: () => ({ history: { back: historyBack } }),
}));

vi.mock("#/features/screens/seriesDetails/seriesDetails", () => ({
	deleteSeries: vi.fn(),
}));

const toast = vi.fn();
vi.mock("#/components/hooks/useToast", () => ({
	useToast: () => ({ toast }),
}));

vi.mock("#/features/navigation/topBar/TopBar", () => ({
	TopBar: (props: { right?: React.ReactNode }) => (
		<div data-testid="top-bar-right">{props.right}</div>
	),
}));

vi.mock(
	"#/features/screens/seriesDetails/components/SeriesDetailsHeader",
	() => ({
		SeriesDetailsHeader: (props: {
			onRequestDelete: () => void;
			isDeleting: boolean;
		}) => (
			<div data-testid="series-details-header">
				<button
					type="button"
					onClick={props.onRequestDelete}
					disabled={props.isDeleting}
				>
					seriesDetails.delete
				</button>
			</div>
		),
	}),
);

vi.mock(
	"#/features/screens/seriesDetails/components/SeriesDetailsOverview",
	() => ({
		SeriesDetailsOverview: () => <div data-testid="series-details-overview" />,
	}),
);

vi.mock("#/features/screens/seriesDetails/components/SeriesItems", () => ({
	SeriesItems: () => <div data-testid="series-items" />,
}));

vi.mock(
	"#/features/screens/seriesDetails/components/MissingSeriesItems",
	() => ({
		MissingSeriesItems: ({
			seriesId,
			seriesType,
		}: {
			seriesId: number;
			seriesType: string;
		}) => (
			<div
				data-testid="missing-series-items"
				data-series-id={seriesId}
				data-series-type={seriesType}
			/>
		),
	}),
);

vi.mock("#/features/screens/seriesDetails/components/AddPodcastArc", () => ({
	AddPodcastArc: ({
		seriesType,
		seriesName,
		items,
	}: {
		seriesType: string;
		seriesName: string;
		items: unknown[];
	}) => (
		<div
			data-testid="add-podcast-arc"
			data-series-type={seriesType}
			data-series-name={seriesName}
			data-items-count={items.length}
		/>
	),
}));

function clickDeleteSeries() {
	fireEvent.click(screen.getByText("seriesDetails.delete"));
}

function confirmDelete() {
	fireEvent.click(screen.getByText("common.confirmDelete"));
}

function cancelDelete() {
	fireEvent.click(screen.getByText("common.cancel"));
}

afterEach(cleanup);
beforeEach(() => vi.clearAllMocks());

describe("SeriesDetailsScreen", () => {
	it("renders the header, overview, items, missing-items, and add-arc sections in order", () => {
		render(<SeriesDetailsScreen />);

		const header = screen.getByTestId("series-details-header");
		const overview = screen.getByTestId("series-details-overview");
		const libraryItems = screen.getByTestId("series-items");
		const missingItems = screen.getByTestId("missing-series-items");
		const addPodcastArc = screen.getByTestId("add-podcast-arc");

		for (const [earlier, later] of [
			[header, overview],
			[overview, libraryItems],
			[libraryItems, missingItems],
			[missingItems, addPodcastArc],
		]) {
			expect(
				earlier.compareDocumentPosition(later) &
					Node.DOCUMENT_POSITION_FOLLOWING,
			).toBeTruthy();
		}
	});

	it("passes the series id and type to the missing-items section", () => {
		render(<SeriesDetailsScreen />);

		const missingItems = screen.getByTestId("missing-series-items");
		expect(missingItems).toHaveAttribute(
			"data-series-id",
			String(seriesDetailsFixture.id),
		);
		expect(missingItems).toHaveAttribute(
			"data-series-type",
			seriesDetailsFixture.type,
		);
	});

	it("passes the series type, name, and items to the add-podcast-arc section", () => {
		render(<SeriesDetailsScreen />);

		const addPodcastArc = screen.getByTestId("add-podcast-arc");
		expect(addPodcastArc).toHaveAttribute(
			"data-series-type",
			seriesDetailsFixture.type,
		);
		expect(addPodcastArc).toHaveAttribute(
			"data-series-name",
			seriesDetailsFixture.name,
		);
		expect(addPodcastArc).toHaveAttribute(
			"data-items-count",
			String(seriesDetailsFixture.items.length),
		);
	});

	it("renders the navigation TopBar with no right-side content, and wires the delete action through the header", () => {
		render(<SeriesDetailsScreen />);

		expect(screen.getByTestId("top-bar-right")).toBeEmptyDOMElement();
		expect(screen.getByText("seriesDetails.delete")).toBeInTheDocument();
	});

	it("opens the confirmation dialog without deleting immediately", async () => {
		const { deleteSeries } = await import(
			"#/features/screens/seriesDetails/seriesDetails"
		);
		render(<SeriesDetailsScreen />);

		clickDeleteSeries();

		expect(screen.getByText("seriesDetails.deleteTitle")).toBeInTheDocument();
		expect(deleteSeries).not.toHaveBeenCalled();
	});

	it("closes the dialog without deleting when cancel is clicked", async () => {
		const { deleteSeries } = await import(
			"#/features/screens/seriesDetails/seriesDetails"
		);
		render(<SeriesDetailsScreen />);

		clickDeleteSeries();
		cancelDelete();

		expect(
			screen.queryByText("seriesDetails.deleteTitle"),
		).not.toBeInTheDocument();
		expect(deleteSeries).not.toHaveBeenCalled();
	});

	it("deletes the series and returns to the previous page when confirmed", async () => {
		const { deleteSeries } = await import(
			"#/features/screens/seriesDetails/seriesDetails"
		);
		vi.mocked(deleteSeries).mockResolvedValue();
		render(<SeriesDetailsScreen />);

		clickDeleteSeries();
		confirmDelete();

		await vi.waitFor(() => expect(historyBack).toHaveBeenCalled());
		expect(deleteSeries).toHaveBeenCalledWith({ data: { seriesId: 12 } });
	});

	it("shows a destructive toast and does not navigate when the delete fails", async () => {
		const { deleteSeries } = await import(
			"#/features/screens/seriesDetails/seriesDetails"
		);
		vi.mocked(deleteSeries).mockRejectedValue(new Error("network down"));
		render(<SeriesDetailsScreen />);

		clickDeleteSeries();
		confirmDelete();

		await vi.waitFor(() =>
			expect(toast).toHaveBeenCalledWith("seriesDetails.deleteFailed", {
				variant: "destructive",
			}),
		);
		expect(historyBack).not.toHaveBeenCalled();
	});
});
