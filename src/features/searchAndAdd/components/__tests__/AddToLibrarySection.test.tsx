import {
	act,
	cleanup,
	fireEvent,
	render,
	screen,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AddToLibrarySection } from "../AddToLibrarySection";

vi.mock("react-i18next", () => ({
	useTranslation: () => ({
		t: (key: string, options?: { query?: string }) =>
			options?.query ? `${key}:${options.query}` : key,
	}),
}));

const searchMedia = vi.fn();
vi.mock("#/features/mediaItemSearch/mediaItemSearch", () => ({
	searchMedia: (...args: unknown[]) => searchMedia(...args),
}));

vi.mock(
	"#/features/mediaItemSearch/components/searchResults/SearchResults",
	() => ({
		SearchResults: ({
			isSearching,
			results,
		}: {
			isSearching: boolean;
			results: unknown[];
		}) => (
			<div data-testid="search-results">
				{isSearching ? "searching" : `results:${results.length}`}
			</div>
		),
	}),
);

vi.mock("#/features/mediaItemSearch/components/CreateCustomItemDialog", () => ({
	CreateCustomItemDialog: ({
		isOpen,
		initialTitle,
		initialType,
	}: {
		isOpen: boolean;
		initialTitle?: string;
		initialType?: string | null;
	}) =>
		isOpen ? (
			<div data-testid="create-custom-dialog">
				{initialTitle}:{String(initialType)}
			</div>
		) : null,
}));

afterEach(cleanup);
afterEach(() => searchMedia.mockClear());

function renderSection(
	query = "severance",
	filterType: "all" | "book" = "all",
) {
	return render(
		<AddToLibrarySection
			query={query}
			filterType={filterType}
			onClose={vi.fn()}
		/>,
	);
}

describe("AddToLibrarySection", () => {
	it("starts collapsed with a Search row and no create-manually row", () => {
		renderSection();

		expect(
			screen.getByText("searchAndAdd.addSectionSearchLabel"),
		).toBeInTheDocument();
		expect(
			screen.queryByText(/searchAndAdd.createCustomRow/),
		).not.toBeInTheDocument();
	});

	it("never calls searchMedia while collapsed, even as the query/filter change", async () => {
		const { rerender } = renderSection("severance", "all");
		await new Promise((resolve) => setTimeout(resolve, 500));

		rerender(
			<AddToLibrarySection query="dune" filterType="book" onClose={vi.fn()} />,
		);
		await new Promise((resolve) => setTimeout(resolve, 500));

		expect(searchMedia).not.toHaveBeenCalled();
	});

	it("fires exactly one searchMedia call with the current query/filter once the Search row is activated", async () => {
		vi.useFakeTimers();
		searchMedia.mockResolvedValueOnce([]);

		renderSection("severance", "all");
		fireEvent.click(screen.getByText("searchAndAdd.addSectionSearchLabel"));

		await act(async () => {
			await vi.advanceTimersByTimeAsync(400);
		});

		expect(searchMedia).toHaveBeenCalledOnce();
		expect(searchMedia).toHaveBeenCalledWith({
			data: { query: "severance", type: "all" },
		});

		vi.useRealTimers();
	});

	it("shows the create-manually row only once expanded", async () => {
		vi.useFakeTimers();
		searchMedia.mockResolvedValueOnce([]);

		renderSection("severance", "all");
		fireEvent.click(screen.getByText("searchAndAdd.addSectionSearchLabel"));
		await act(async () => {
			await vi.advanceTimersByTimeAsync(400);
		});

		expect(
			screen.getByText("searchAndAdd.createCustomRow:severance"),
		).toBeInTheDocument();

		vi.useRealTimers();
	});

	it("opens CreateCustomItemDialog pre-filled with the current query and filter type when the create-manually row is clicked", async () => {
		vi.useFakeTimers();
		searchMedia.mockResolvedValueOnce([]);

		renderSection("dune", "book");
		fireEvent.click(screen.getByText("searchAndAdd.addSectionSearchLabel"));
		await act(async () => {
			await vi.advanceTimersByTimeAsync(400);
		});

		fireEvent.click(screen.getByText("searchAndAdd.createCustomRow:dune"));

		expect(screen.getByTestId("create-custom-dialog")).toHaveTextContent(
			"dune:book",
		);

		vi.useRealTimers();
	});

	it("re-fires searchMedia on the normal debounce when the query changes after expanding", async () => {
		vi.useFakeTimers();
		searchMedia.mockResolvedValue([]);

		const { rerender } = renderSection("severance", "all");
		fireEvent.click(screen.getByText("searchAndAdd.addSectionSearchLabel"));
		await act(async () => {
			await vi.advanceTimersByTimeAsync(400);
		});
		searchMedia.mockClear();

		rerender(
			<AddToLibrarySection query="sever" filterType="all" onClose={vi.fn()} />,
		);
		await act(async () => {
			await vi.advanceTimersByTimeAsync(400);
		});

		expect(searchMedia).toHaveBeenCalledWith({
			data: { query: "sever", type: "all" },
		});

		vi.useRealTimers();
	});
});
