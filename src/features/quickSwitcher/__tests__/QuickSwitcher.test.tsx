import {
	act,
	cleanup,
	fireEvent,
	render,
	screen,
} from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { MediaItemStatus, MediaItemType } from "#/lib/enums";
import { QuickSwitcher } from "../QuickSwitcher";
import type { QuickSwitcherResult } from "../types";

// Mirrors how QuickSwitcherProvider really wires isOpen/onClose — onClose
// genuinely flips isOpen to false, unlike a static prop in a test.
function StatefulQuickSwitcher() {
	const [isOpen, setIsOpen] = useState(true);
	return <QuickSwitcher isOpen={isOpen} onClose={() => setIsOpen(false)} />;
}

const navigate = vi.fn();
vi.mock("@tanstack/react-router", () => ({
	useNavigate: () => navigate,
}));

// ResponsiveDialog branches on this; pin to the desktop Dialog so these tests
// exercise one deterministic shell. The mobile Sheet branch is covered by
// responsive-dialog.tsx's own test suite.
vi.mock("#/components/hooks/useIsMobile", () => ({
	useIsMobile: () => false,
}));

vi.mock("react-i18next", () => ({
	useTranslation: () => ({
		t: (key: string, options?: { query?: string }) =>
			options?.query ? `${key}:${options.query}` : key,
	}),
}));

const searchQuickSwitcher = vi.fn();
vi.mock("#/features/quickSwitcher/quickSwitcher", () => ({
	searchQuickSwitcher: (...args: unknown[]) => searchQuickSwitcher(...args),
}));

vi.mock("#/features/mediaItemSearch/MediaItemSearchPopup", () => ({
	SearchPopup: ({
		isOpen,
		initialQuery,
	}: {
		isOpen: boolean;
		initialQuery?: string;
	}) =>
		isOpen ? <div data-testid="add-item-popup">{initialQuery}</div> : null,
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

afterEach(cleanup);
afterEach(() => {
	navigate.mockClear();
	searchQuickSwitcher.mockClear();
});

const titleResult: QuickSwitcherResult = {
	kind: "title",
	id: 42,
	title: "Severance",
	type: MediaItemType.TV_SHOW,
	status: MediaItemStatus.IN_PROGRESS,
	coverImageUrl: null,
};

async function typeQuery(query: string) {
	fireEvent.change(screen.getByRole("textbox"), {
		target: { value: query },
	});
	await act(async () => {
		await vi.advanceTimersByTimeAsync(400);
	});
}

describe("QuickSwitcher", () => {
	it("reserves the results area's minimum height before anything has been typed", () => {
		render(<QuickSwitcher isOpen onClose={vi.fn()} />);
		expect(screen.getByTestId("quick-switcher-results")).toHaveClass(
			"min-h-24",
		);
	});

	it("keeps the search-and-add row mounted but invisible and out of keyboard nav before typing", () => {
		render(<QuickSwitcher isOpen onClose={vi.fn()} />);

		const searchAndAddButton = screen
			.getByText("quickSwitcher.searchAndAdd")
			.closest("button");

		expect(searchAndAddButton).toHaveClass("invisible");
		expect(searchAndAddButton).not.toHaveAttribute("data-result");
	});

	it("makes the search-and-add row visible and keyboard-navigable once there's a query", async () => {
		vi.useFakeTimers();
		searchQuickSwitcher.mockResolvedValueOnce({ results: [], hasMore: false });

		render(<QuickSwitcher isOpen onClose={vi.fn()} />);
		await typeQuery("severance");

		const searchAndAddButton = screen
			.getByText("quickSwitcher.searchAndAdd:severance")
			.closest("button");

		expect(searchAndAddButton).not.toHaveClass("invisible");
		expect(searchAndAddButton).toHaveAttribute("data-result");

		vi.useRealTimers();
	});

	it("gives the search-and-add row a visible focus ring", async () => {
		vi.useFakeTimers();
		searchQuickSwitcher.mockResolvedValueOnce({ results: [], hasMore: false });

		render(<QuickSwitcher isOpen onClose={vi.fn()} />);
		await typeQuery("severance");

		const searchAndAddButton = screen
			.getByText("quickSwitcher.searchAndAdd:severance")
			.closest("button");

		expect(searchAndAddButton).toHaveClass("focus:ring-2", "focus:ring-ring");

		vi.useRealTimers();
	});

	it("shows a searching indicator instead of the no-matches note while a search is in flight", async () => {
		vi.useFakeTimers();
		let resolveSearch!: (value: {
			results: QuickSwitcherResult[];
			hasMore: boolean;
		}) => void;
		searchQuickSwitcher.mockImplementationOnce(
			() =>
				new Promise((resolve) => {
					resolveSearch = resolve;
				}),
		);

		render(<QuickSwitcher isOpen onClose={vi.fn()} />);
		fireEvent.change(screen.getByRole("textbox"), {
			target: { value: "severance" },
		});
		await act(async () => {
			await vi.advanceTimersByTimeAsync(400);
		});

		expect(screen.getByText("quickSwitcher.searching")).toBeInTheDocument();
		expect(
			screen.queryByText("quickSwitcher.noMatchesTitle"),
		).not.toBeInTheDocument();

		await act(async () => {
			resolveSearch({ results: [], hasMore: false });
			await Promise.resolve();
		});

		expect(
			screen.queryByText("quickSwitcher.searching"),
		).not.toBeInTheDocument();
		expect(
			screen.getByText("quickSwitcher.noMatchesTitle"),
		).toBeInTheDocument();

		vi.useRealTimers();
	});

	it("renders the best match as the hero result and navigates on Enter", async () => {
		vi.useFakeTimers();
		searchQuickSwitcher.mockResolvedValueOnce({
			results: [titleResult],
			hasMore: false,
		});

		render(<QuickSwitcher isOpen onClose={vi.fn()} />);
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
		searchQuickSwitcher.mockResolvedValueOnce({
			results: [titleResult],
			hasMore: false,
		});
		const onClose = vi.fn();

		render(<QuickSwitcher isOpen onClose={onClose} />);
		await typeQuery("severance");

		fireEvent.click(screen.getByText("Severance"));

		expect(onClose).toHaveBeenCalled();

		vi.useRealTimers();
	});

	it("shows the no-matches note and the search-and-add row when nothing matches", async () => {
		vi.useFakeTimers();
		searchQuickSwitcher.mockResolvedValueOnce({ results: [], hasMore: false });

		render(<QuickSwitcher isOpen onClose={vi.fn()} />);
		await typeQuery("nothing here");

		expect(
			screen.getByText("quickSwitcher.noMatchesFor:nothing here"),
		).toBeInTheDocument();
		expect(
			screen.getByText("quickSwitcher.searchAndAdd:nothing here"),
		).toBeInTheDocument();
		expect(screen.queryByText("Severance")).not.toBeInTheDocument();

		vi.useRealTimers();
	});

	it("closes itself and opens the Add Item popup pre-filled when search-and-add is activated", async () => {
		vi.useFakeTimers();

		// Uses a stateful isOpen/onClose pair (not static props) so that closing
		// the quick switcher for real, the way QuickSwitcherProvider does, can't
		// silently clobber the Add Item popup's own open state.
		searchQuickSwitcher.mockResolvedValueOnce({ results: [], hasMore: false });

		render(<StatefulQuickSwitcher />);
		await typeQuery("thousand splendid");

		fireEvent.click(
			screen.getByText("quickSwitcher.searchAndAdd:thousand splendid"),
		);

		expect(screen.getByTestId("add-item-popup")).toHaveTextContent(
			"thousand splendid",
		);

		vi.useRealTimers();
	});

	it("shows a show-more-results row when more results exist, and appends the new results on click without losing the current ones", async () => {
		vi.useFakeTimers();
		searchQuickSwitcher.mockResolvedValueOnce({
			results: [titleResult],
			hasMore: true,
		});

		render(<QuickSwitcher isOpen onClose={vi.fn()} />);
		await typeQuery("severance");

		expect(searchQuickSwitcher).toHaveBeenLastCalledWith({
			data: { query: "severance" },
		});

		const expandedResult: QuickSwitcherResult = {
			...titleResult,
			id: 99,
			title: "Severance: The Lexington Letter",
		};
		let resolveExpandedSearch!: (value: {
			results: QuickSwitcherResult[];
			hasMore: boolean;
		}) => void;
		searchQuickSwitcher.mockImplementationOnce(
			() =>
				new Promise((resolve) => {
					resolveExpandedSearch = resolve;
				}),
		);

		fireEvent.click(screen.getByText("quickSwitcher.showMoreResults"));

		// The original result is still shown while the expanded fetch is in flight.
		expect(screen.getByText("Severance")).toBeInTheDocument();

		await act(async () => {
			resolveExpandedSearch({
				results: [titleResult, expandedResult],
				hasMore: false,
			});
			await Promise.resolve();
		});

		expect(searchQuickSwitcher).toHaveBeenLastCalledWith({
			data: { query: "severance", isExpanded: true },
		});
		expect(screen.getByText("Severance")).toBeInTheDocument();
		expect(
			screen.getByText("Severance: The Lexington Letter"),
		).toBeInTheDocument();
		expect(
			screen.queryByText("quickSwitcher.showMoreResults"),
		).not.toBeInTheDocument();

		vi.useRealTimers();
	});

	it("does not show a show-more-results row when there are no additional matches", async () => {
		vi.useFakeTimers();
		searchQuickSwitcher.mockResolvedValueOnce({
			results: [titleResult],
			hasMore: false,
		});

		render(<QuickSwitcher isOpen onClose={vi.fn()} />);
		await typeQuery("severance");

		expect(
			screen.queryByText("quickSwitcher.showMoreResults"),
		).not.toBeInTheDocument();

		vi.useRealTimers();
	});

	it("collapses back to the default results and re-fetches when the query changes after expanding", async () => {
		vi.useFakeTimers();
		searchQuickSwitcher.mockResolvedValueOnce({
			results: [titleResult],
			hasMore: true,
		});

		render(<QuickSwitcher isOpen onClose={vi.fn()} />);
		await typeQuery("severance");

		searchQuickSwitcher.mockResolvedValueOnce({
			results: [titleResult],
			hasMore: false,
		});
		fireEvent.click(screen.getByText("quickSwitcher.showMoreResults"));
		await act(async () => {
			await Promise.resolve();
		});

		searchQuickSwitcher.mockResolvedValueOnce({
			results: [titleResult],
			hasMore: true,
		});
		await typeQuery("sever");

		expect(searchQuickSwitcher).toHaveBeenLastCalledWith({
			data: { query: "sever" },
		});

		vi.useRealTimers();
	});

	it("closes without navigating when Escape is pressed", () => {
		const onClose = vi.fn();
		render(<QuickSwitcher isOpen onClose={onClose} />);

		fireEvent.keyDown(document, { key: "Escape" });

		expect(onClose).toHaveBeenCalled();
		expect(navigate).not.toHaveBeenCalled();
	});
});
