import {
	act,
	cleanup,
	fireEvent,
	render,
	screen,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { MediaItemStatus, MediaItemType } from "#/lib/enums";
import { SearchAndAdd } from "../SearchAndAdd";
import type { LibraryResult } from "../types";

const navigate = vi.fn();
vi.mock("@tanstack/react-router", () => ({
	useNavigate: () => navigate,
}));

// ResponsiveDialog branches on this; most tests pin to the desktop Dialog so
// they exercise one deterministic shell (the mobile Sheet branch itself is
// covered by responsive-dialog.tsx's own test suite). A few tests below flip
// this to mobile to prove the Close button here is wired to the right handler.
let isMobile = false;
vi.mock("#/components/hooks/useIsMobile", () => ({
	useIsMobile: () => isMobile,
}));

vi.mock("react-i18next", () => ({
	useTranslation: () => ({
		t: (key: string, options?: { query?: string }) =>
			options?.query ? `${key}:${options.query}` : key,
	}),
}));

const searchLibrary = vi.fn();
vi.mock("#/features/searchAndAdd/searchAndAdd", () => ({
	searchLibrary: (...args: unknown[]) => searchLibrary(...args),
}));

vi.mock("../components/TitleResultRow", () => ({
	TitleResultRow: ({ result }: { result: { title: string } }) => (
		<span>{result.title}</span>
	),
}));
vi.mock("../components/CreatorResultRow", () => ({
	CreatorResultRow: ({ result }: { result: { name: string } }) => (
		<span>{result.name}</span>
	),
}));
vi.mock("../components/SeriesResultRow", () => ({
	SeriesResultRow: ({ result }: { result: { name: string } }) => (
		<span>{result.name}</span>
	),
}));
vi.mock("../components/SavedViewResultRow", () => ({
	SavedViewResultRow: ({ result }: { result: { name: string } }) => (
		<span>{result.name}</span>
	),
}));
vi.mock("../components/AddToLibrarySection", () => ({
	AddToLibrarySection: ({
		query,
		filterType,
	}: {
		query: string;
		filterType: string;
	}) => (
		<div data-testid="add-to-library-section">
			{query}:{filterType}
		</div>
	),
}));

afterEach(cleanup);
afterEach(() => {
	navigate.mockClear();
	searchLibrary.mockClear();
	isMobile = false;
});

const titleResult: LibraryResult = {
	kind: "title",
	id: 42,
	title: "Severance",
	type: MediaItemType.TV_SHOW,
	status: MediaItemStatus.IN_PROGRESS,
	coverImageUrl: null,
	creatorName: null,
	releaseDate: null,
	seriesName: null,
	seriesBookNumber: null,
};

async function typeQuery(query: string) {
	fireEvent.change(screen.getByRole("textbox"), {
		target: { value: query },
	});
	await act(async () => {
		await vi.advanceTimersByTimeAsync(400);
	});
}

describe("SearchAndAdd", () => {
	it("reserves the results area's minimum height before anything has been typed", () => {
		render(<SearchAndAdd isOpen onClose={vi.fn()} />);
		expect(screen.getByTestId("quick-switcher-results")).toHaveClass(
			"min-h-24",
		);
	});

	it("shows a searching indicator instead of the no-matches note while a search is in flight", async () => {
		vi.useFakeTimers();
		let resolveSearch!: (value: {
			results: LibraryResult[];
			hasMore: boolean;
		}) => void;
		searchLibrary.mockImplementationOnce(
			() =>
				new Promise((resolve) => {
					resolveSearch = resolve;
				}),
		);

		render(<SearchAndAdd isOpen onClose={vi.fn()} />);
		fireEvent.change(screen.getByRole("textbox"), {
			target: { value: "severance" },
		});
		await act(async () => {
			await vi.advanceTimersByTimeAsync(400);
		});

		expect(screen.getByText("searchAndAdd.searching")).toBeInTheDocument();
		expect(
			screen.queryByText("searchAndAdd.noMatchesTitle"),
		).not.toBeInTheDocument();

		await act(async () => {
			resolveSearch({ results: [], hasMore: false });
			await Promise.resolve();
		});

		expect(
			screen.queryByText("searchAndAdd.searching"),
		).not.toBeInTheDocument();
		expect(screen.getByText("searchAndAdd.noMatchesTitle")).toBeInTheDocument();

		vi.useRealTimers();
	});

	it("shows an 'in your library' section label above the results when there are matches", async () => {
		vi.useFakeTimers();
		searchLibrary.mockResolvedValueOnce({
			results: [titleResult],
			hasMore: false,
		});

		render(<SearchAndAdd isOpen onClose={vi.fn()} />);
		await typeQuery("severance");

		expect(screen.getByText("searchAndAdd.libraryHeading")).toBeInTheDocument();

		vi.useRealTimers();
	});

	it("renders the best match as the hero result and navigates on Enter", async () => {
		vi.useFakeTimers();
		searchLibrary.mockResolvedValueOnce({
			results: [titleResult],
			hasMore: false,
		});

		render(<SearchAndAdd isOpen onClose={vi.fn()} />);
		await typeQuery("severance");

		const row = screen.getByText("Severance").closest("[data-result]");
		expect(row).not.toBeNull();
		(row as HTMLElement).focus();

		fireEvent.keyDown(row as HTMLElement, { key: "Enter" });

		expect(navigate).toHaveBeenCalledWith({
			to: "/mediaItemDetails/$mediaItemId",
			params: { mediaItemId: "42" },
		});

		vi.useRealTimers();
	});

	it("closes the dialog when a result is selected", async () => {
		vi.useFakeTimers();
		searchLibrary.mockResolvedValueOnce({
			results: [titleResult],
			hasMore: false,
		});
		const onClose = vi.fn();

		render(<SearchAndAdd isOpen onClose={onClose} />);
		await typeQuery("severance");

		fireEvent.click(screen.getByText("Severance"));

		expect(onClose).toHaveBeenCalled();

		vi.useRealTimers();
	});

	it("shows the no-matches note when nothing matches, alongside the add-to-library section", async () => {
		vi.useFakeTimers();
		searchLibrary.mockResolvedValueOnce({ results: [], hasMore: false });

		render(<SearchAndAdd isOpen onClose={vi.fn()} />);
		await typeQuery("nothing here");

		expect(
			screen.getByText("searchAndAdd.noMatchesFor:nothing here"),
		).toBeInTheDocument();
		expect(screen.queryByText("Severance")).not.toBeInTheDocument();
		expect(screen.getByTestId("add-to-library-section")).toBeInTheDocument();

		vi.useRealTimers();
	});

	it("renders the add-to-library section with the current query and filter type, never a second dialog", async () => {
		vi.useFakeTimers();
		searchLibrary.mockResolvedValueOnce({ results: [], hasMore: false });

		render(<SearchAndAdd isOpen onClose={vi.fn()} />);
		await typeQuery("thousand splendid");

		expect(screen.getByTestId("add-to-library-section")).toHaveTextContent(
			"thousand splendid:all",
		);
		expect(screen.getAllByRole("dialog")).toHaveLength(1);

		vi.useRealTimers();
	});

	it("shows a show-more-results row when more results exist, and appends the new results on click without losing the current ones", async () => {
		vi.useFakeTimers();
		searchLibrary.mockResolvedValueOnce({
			results: [titleResult],
			hasMore: true,
		});

		render(<SearchAndAdd isOpen onClose={vi.fn()} />);
		await typeQuery("severance");

		expect(searchLibrary).toHaveBeenLastCalledWith({
			data: { query: "severance", type: "all" },
		});

		const expandedResult: LibraryResult = {
			...titleResult,
			id: 99,
			title: "Severance: The Lexington Letter",
		};
		let resolveExpandedSearch!: (value: {
			results: LibraryResult[];
			hasMore: boolean;
		}) => void;
		searchLibrary.mockImplementationOnce(
			() =>
				new Promise((resolve) => {
					resolveExpandedSearch = resolve;
				}),
		);

		fireEvent.click(screen.getByText("searchAndAdd.showMoreResults"));

		// The original result is still shown while the expanded fetch is in flight.
		expect(screen.getByText("Severance")).toBeInTheDocument();

		await act(async () => {
			resolveExpandedSearch({
				results: [titleResult, expandedResult],
				hasMore: false,
			});
			await Promise.resolve();
		});

		expect(searchLibrary).toHaveBeenLastCalledWith({
			data: { query: "severance", type: "all", isExpanded: true },
		});
		expect(screen.getByText("Severance")).toBeInTheDocument();
		expect(
			screen.getByText("Severance: The Lexington Letter"),
		).toBeInTheDocument();
		expect(
			screen.queryByText("searchAndAdd.showMoreResults"),
		).not.toBeInTheDocument();

		vi.useRealTimers();
	});

	it("does not show a show-more-results row when there are no additional matches", async () => {
		vi.useFakeTimers();
		searchLibrary.mockResolvedValueOnce({
			results: [titleResult],
			hasMore: false,
		});

		render(<SearchAndAdd isOpen onClose={vi.fn()} />);
		await typeQuery("severance");

		expect(
			screen.queryByText("searchAndAdd.showMoreResults"),
		).not.toBeInTheDocument();

		vi.useRealTimers();
	});

	it("collapses back to the default results and re-fetches when the query changes after expanding", async () => {
		vi.useFakeTimers();
		searchLibrary.mockResolvedValueOnce({
			results: [titleResult],
			hasMore: true,
		});

		render(<SearchAndAdd isOpen onClose={vi.fn()} />);
		await typeQuery("severance");

		searchLibrary.mockResolvedValueOnce({
			results: [titleResult],
			hasMore: false,
		});
		fireEvent.click(screen.getByText("searchAndAdd.showMoreResults"));
		await act(async () => {
			await Promise.resolve();
		});

		searchLibrary.mockResolvedValueOnce({
			results: [titleResult],
			hasMore: true,
		});
		await typeQuery("sever");

		expect(searchLibrary).toHaveBeenLastCalledWith({
			data: { query: "sever", type: "all" },
		});

		vi.useRealTimers();
	});

	it("re-issues the library query with the selected type when a filter pill is clicked", async () => {
		vi.useFakeTimers();
		searchLibrary.mockResolvedValue({ results: [], hasMore: false });

		render(<SearchAndAdd isOpen onClose={vi.fn()} />);
		await typeQuery("severance");

		fireEvent.click(screen.getByText("mediaType.book"));
		await act(async () => {
			await vi.advanceTimersByTimeAsync(400);
		});

		expect(searchLibrary).toHaveBeenLastCalledWith({
			data: { query: "severance", type: MediaItemType.BOOK },
		});

		vi.useRealTimers();
	});

	it("moves focus from the input to the active filter pill on ArrowDown", () => {
		render(<SearchAndAdd isOpen onClose={vi.fn()} />);

		const input = screen.getByRole("textbox");
		input.focus();
		fireEvent.keyDown(input, { key: "ArrowDown" });

		const activeFilter = screen.getByText("library.allTypes").closest("button");
		expect(activeFilter).toHaveAttribute("aria-pressed", "true");
		expect(document.activeElement).toBe(activeFilter);
	});

	it("cycles focus between filter pills with ArrowRight and activates the target pill", () => {
		render(<SearchAndAdd isOpen onClose={vi.fn()} />);

		const allFilter = screen.getByText("library.allTypes").closest("button");
		(allFilter as HTMLElement).focus();
		fireEvent.keyDown(allFilter as HTMLElement, { key: "ArrowRight" });

		const bookFilter = screen.getByText("mediaType.book").closest("button");
		expect(document.activeElement).toBe(bookFilter);
		expect(bookFilter).toHaveAttribute("aria-pressed", "true");
	});

	it("moves focus from the last filter pill to the first result on ArrowDown", async () => {
		vi.useFakeTimers();
		searchLibrary.mockResolvedValueOnce({
			results: [titleResult],
			hasMore: false,
		});

		render(<SearchAndAdd isOpen onClose={vi.fn()} />);
		await typeQuery("severance");

		const podcastFilter = screen
			.getByText("mediaType.podcast")
			.closest("button");
		(podcastFilter as HTMLElement).focus();
		fireEvent.keyDown(podcastFilter as HTMLElement, { key: "ArrowDown" });

		const firstResult = screen.getByText("Severance").closest("[data-result]");
		expect(document.activeElement).toBe(firstResult);

		vi.useRealTimers();
	});

	it("closes without navigating when Escape is pressed", () => {
		const onClose = vi.fn();
		render(<SearchAndAdd isOpen onClose={onClose} />);

		fireEvent.keyDown(document, { key: "Escape" });

		expect(onClose).toHaveBeenCalled();
		expect(navigate).not.toHaveBeenCalled();
	});

	it("closes from the header's Close button at a mobile viewport", () => {
		isMobile = true;
		const onClose = vi.fn();
		render(<SearchAndAdd isOpen onClose={onClose} />);

		fireEvent.click(screen.getByRole("button", { name: "common.close" }));

		expect(onClose).toHaveBeenCalledTimes(1);
	});

	it("renders no Save button in the header at a mobile viewport", () => {
		isMobile = true;
		render(<SearchAndAdd isOpen onClose={vi.fn()} />);

		expect(
			screen.queryByRole("button", { name: /save/i }),
		).not.toBeInTheDocument();
	});
});
