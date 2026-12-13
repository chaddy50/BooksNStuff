import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MediaItemDetailsScreen } from "#/features/screens/mediaItemDetails/MediaItemDetailsScreen";

vi.mock("react-i18next", () => ({
	useTranslation: () => ({ t: (key: string) => key }),
}));

const toast = vi.fn();
vi.mock("#/components/hooks/useToast", () => ({
	useToast: () => ({ toast }),
}));

const historyBack = vi.fn();
const invalidate = vi.fn();
let locationState: { genreSuggestions?: string[] } | undefined;
let loaderData: {
	id: number;
	title: string;
	instances: unknown[];
	genreId: number | null;
} = {
	id: 7,
	title: "Test Item",
	instances: [],
	genreId: null,
};

vi.mock("@tanstack/react-router", () => ({
	getRouteApi: () => ({
		useLoaderData: () => loaderData,
	}),
	useBlocker: () => ({ status: "idle" }),
	useRouter: () => ({ invalidate, history: { back: historyBack } }),
	useRouterState: () => locationState,
}));

vi.mock(
	"#/features/screens/mediaItemDetails/components/setGenre/SetGenreDialog",
	() => ({
		SetGenreDialog: (props: {
			isOpen: boolean;
			suggestedGenres: string[];
			onClose: () => void;
		}) =>
			props.isOpen ? (
				<div data-testid="set-genre-dialog">
					{props.suggestedGenres.join(",")}
					<button type="button" onClick={props.onClose}>
						close genre dialog
					</button>
				</div>
			) : null,
	}),
);

vi.mock("#/features/navigation/topBar/TopBar", () => ({
	TopBar: (props: { right?: React.ReactNode }) => (
		<div data-testid="top-bar-right">{props.right}</div>
	),
}));

vi.mock(
	"#/features/screens/mediaItemDetails/components/header/MediaItemDetailsHeader",
	() => ({
		MediaItemDetailsHeader: (props: {
			onRequestDelete: () => void;
			isDeleting: boolean;
		}) => (
			<div data-testid="header">
				<button
					type="button"
					onClick={props.onRequestDelete}
					disabled={props.isDeleting}
				>
					mediaItemDetails.removeFromLibrary
				</button>
			</div>
		),
	}),
);

vi.mock(
	"#/features/screens/mediaItemDetails/components/overview/OverviewTab",
	() => ({
		OverviewTab: () => <div data-testid="overview-tab" />,
	}),
);

vi.mock(
	"#/features/screens/mediaItemDetails/components/relatedItems/RelatedItems",
	() => ({
		RelatedItems: () => <div data-testid="related-items" />,
	}),
);

vi.mock(
	"#/features/screens/mediaItemDetails/components/history/History",
	() => ({
		History: () => <div data-testid="history" />,
	}),
);

vi.mock("#/features/screens/mediaItemDetails/mediaItemDetails", () => ({
	removeFromLibrary: vi.fn(),
}));

function clickRemoveFromLibrary() {
	fireEvent.click(screen.getByText("mediaItemDetails.removeFromLibrary"));
}

function confirmDelete() {
	fireEvent.click(screen.getByText("common.confirmDelete"));
}

function cancelDelete() {
	fireEvent.click(screen.getByText("common.cancel"));
}

afterEach(cleanup);
beforeEach(() => {
	vi.clearAllMocks();
	locationState = undefined;
	loaderData = { id: 7, title: "Test Item", instances: [], genreId: null };
});

describe("MediaItemDetailsScreen", () => {
	it("auto-opens the genre dialog when just-added state is present and no genre is set", () => {
		locationState = { genreSuggestions: ["Fantasy"] };
		render(<MediaItemDetailsScreen />);

		expect(screen.getByTestId("set-genre-dialog")).toHaveTextContent("Fantasy");
	});

	it("does not auto-open the genre dialog on a normal visit with no navigation state", () => {
		locationState = undefined;
		loaderData = { ...loaderData, genreId: null };
		render(<MediaItemDetailsScreen />);

		expect(screen.queryByTestId("set-genre-dialog")).not.toBeInTheDocument();
	});

	it("does not auto-open the genre dialog when the item already has a genre", () => {
		locationState = { genreSuggestions: ["Fantasy"] };
		loaderData = { ...loaderData, genreId: 3 };
		render(<MediaItemDetailsScreen />);

		expect(screen.queryByTestId("set-genre-dialog")).not.toBeInTheDocument();
	});

	it("opens the genre dialog for a newly added item reused on the same route, after being closed for the previous item", () => {
		locationState = undefined;
		loaderData = { id: 7, title: "Item A", instances: [], genreId: null };
		const { rerender } = render(<MediaItemDetailsScreen />);
		expect(screen.queryByTestId("set-genre-dialog")).not.toBeInTheDocument();

		locationState = { genreSuggestions: ["Sci-Fi"] };
		loaderData = { id: 8, title: "Item B", instances: [], genreId: null };
		rerender(<MediaItemDetailsScreen />);

		expect(screen.getByTestId("set-genre-dialog")).toHaveTextContent("Sci-Fi");
	});

	it("keeps the genre dialog closed on a later re-render of the same item after the user closes it", () => {
		locationState = { genreSuggestions: ["Fantasy"] };
		loaderData = { id: 7, title: "Test Item", instances: [], genreId: null };
		const { rerender } = render(<MediaItemDetailsScreen />);
		expect(screen.getByTestId("set-genre-dialog")).toBeInTheDocument();

		fireEvent.click(screen.getByText("close genre dialog"));
		expect(screen.queryByTestId("set-genre-dialog")).not.toBeInTheDocument();

		rerender(<MediaItemDetailsScreen />);

		expect(screen.queryByTestId("set-genre-dialog")).not.toBeInTheDocument();
	});

	it("shows Overview, History, and Related content all at once, with no tab gating", () => {
		render(<MediaItemDetailsScreen />);

		expect(screen.getByTestId("overview-tab")).toBeInTheDocument();
		expect(screen.getByTestId("history")).toBeInTheDocument();
		expect(screen.getByTestId("related-items")).toBeInTheDocument();
		expect(screen.queryByRole("tabpanel")).not.toBeInTheDocument();
	});

	it("uses a wider gap between the header, Overview, History, and Related blocks than within one of them", () => {
		render(<MediaItemDetailsScreen />);

		const container = screen.getByTestId("header").parentElement;

		expect(container).toHaveClass("gap-8", "md:gap-10");
		expect(container).not.toHaveClass("gap-6");
	});

	it("renders the navigation TopBar with no right-side content, and wires the delete action through the header", () => {
		render(<MediaItemDetailsScreen />);

		expect(screen.getByTestId("top-bar-right")).toBeEmptyDOMElement();
		expect(
			screen.getByText("mediaItemDetails.removeFromLibrary"),
		).toBeInTheDocument();
	});

	it("opens the confirmation dialog without deleting immediately", async () => {
		const { removeFromLibrary } = await import(
			"#/features/screens/mediaItemDetails/mediaItemDetails"
		);
		render(<MediaItemDetailsScreen />);

		clickRemoveFromLibrary();

		expect(
			screen.getByText("mediaItemDetails.deleteTitle"),
		).toBeInTheDocument();
		expect(removeFromLibrary).not.toHaveBeenCalled();
	});

	it("closes the dialog without deleting when cancel is clicked", async () => {
		const { removeFromLibrary } = await import(
			"#/features/screens/mediaItemDetails/mediaItemDetails"
		);
		render(<MediaItemDetailsScreen />);

		clickRemoveFromLibrary();
		cancelDelete();

		expect(
			screen.queryByText("mediaItemDetails.deleteTitle"),
		).not.toBeInTheDocument();
		expect(removeFromLibrary).not.toHaveBeenCalled();
	});

	// The server fn is keyed on the item now, not on a separate metadata row.
	it("removes by mediaItemId, never by metadataId", async () => {
		const { removeFromLibrary } = await import(
			"#/features/screens/mediaItemDetails/mediaItemDetails"
		);
		vi.mocked(removeFromLibrary).mockResolvedValue(undefined);
		render(<MediaItemDetailsScreen />);

		clickRemoveFromLibrary();
		confirmDelete();

		expect(removeFromLibrary).toHaveBeenCalledWith({
			data: { mediaItemId: 7 },
		});
		const [payload] = vi.mocked(removeFromLibrary).mock.calls[0];
		expect(payload.data).not.toHaveProperty("metadataId");
	});

	it("returns to the previous page after a successful delete", async () => {
		const { removeFromLibrary } = await import(
			"#/features/screens/mediaItemDetails/mediaItemDetails"
		);
		vi.mocked(removeFromLibrary).mockResolvedValue(undefined);
		render(<MediaItemDetailsScreen />);

		clickRemoveFromLibrary();
		confirmDelete();

		await vi.waitFor(() => expect(historyBack).toHaveBeenCalled());
	});

	it("shows a destructive toast and does not navigate when the delete fails", async () => {
		const { removeFromLibrary } = await import(
			"#/features/screens/mediaItemDetails/mediaItemDetails"
		);
		vi.mocked(removeFromLibrary).mockRejectedValue(new Error("network down"));
		render(<MediaItemDetailsScreen />);

		clickRemoveFromLibrary();
		confirmDelete();

		await vi.waitFor(() =>
			expect(toast).toHaveBeenCalledWith("mediaItemDetails.deleteFailed", {
				variant: "destructive",
			}),
		);
		expect(historyBack).not.toHaveBeenCalled();
	});
});
