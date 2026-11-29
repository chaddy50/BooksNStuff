import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MissingSeriesItems } from "#/features/screens/seriesDetails/components/MissingSeriesItems";
import {
	getMissingSeriesItems,
	type MissingSeriesItem,
} from "#/features/screens/seriesDetails/seriesDetails";
import { MediaItemType } from "#/lib/enums";

vi.mock("react-i18next", () => ({
	useTranslation: () => ({ t: (key: string) => key }),
}));

const routerInvalidate = vi.fn();

vi.mock("@tanstack/react-router", () => ({
	useRouter: () => ({ invalidate: routerInvalidate }),
}));

vi.mock("#/features/screens/seriesDetails/seriesDetails", () => ({
	getMissingSeriesItems: vi.fn(),
}));

/**
 * Stubbed so this suite stays about the section's state machine; the button
 * gives the onAdded cases a clean trigger.
 */
vi.mock(
	"#/features/screens/seriesDetails/components/MissingSeriesItemCard",
	() => ({
		MissingSeriesItemCard: ({
			item,
			onAdded,
		}: {
			item: MissingSeriesItem;
			onAdded: (item: MissingSeriesItem) => void;
		}) => (
			<button type="button" onClick={() => onAdded(item)}>
				{item.title}
			</button>
		),
	}),
);

const getMissingSeriesItemsMock = vi.mocked(getMissingSeriesItems);

const SERIES_ID = 12;

function buildItem(externalId: string, title: string): MissingSeriesItem {
	return {
		externalId,
		externalSource: "hardcover",
		type: MediaItemType.BOOK,
		title,
		metadata: {},
	};
}

const ITEMS = [
	buildItem("1", "The Final Empire"),
	buildItem("2", "The Well of Ascension"),
	buildItem("3", "The Hero of Ages"),
];

function renderSection(seriesType: MediaItemType = MediaItemType.BOOK) {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	});
	return render(
		<QueryClientProvider client={queryClient}>
			<MissingSeriesItems seriesId={SERIES_ID} seriesType={seriesType} />
		</QueryClientProvider>,
	);
}

function getSearchButton() {
	return screen.getByRole("button", { name: "seriesDetails.searchForItems" });
}

async function triggerSearch() {
	fireEvent.click(getSearchButton());
	await waitFor(() => {
		expect(getMissingSeriesItemsMock).toHaveBeenCalled();
	});
}

beforeEach(() => {
	vi.clearAllMocks();
	getMissingSeriesItemsMock.mockResolvedValue(ITEMS);
});

afterEach(cleanup);

describe("MissingSeriesItems", () => {
	it("renders nothing for a TV show series", () => {
		const { container } = renderSection(MediaItemType.TV_SHOW);

		expect(container).toBeEmptyDOMElement();
		expect(getMissingSeriesItemsMock).not.toHaveBeenCalled();
	});

	it("renders nothing for a podcast series", () => {
		const { container } = renderSection(MediaItemType.PODCAST);

		expect(container).toBeEmptyDOMElement();
		expect(getMissingSeriesItemsMock).not.toHaveBeenCalled();
	});

	it("renders a section heading and a search button, with no request made yet", () => {
		renderSection();

		expect(
			screen.getByRole("heading", { name: "seriesDetails.missingItems" }),
		).toBeInTheDocument();
		expect(getSearchButton()).toBeInTheDocument();
		expect(getMissingSeriesItemsMock).not.toHaveBeenCalled();
	});

	it("fetches once for the series when the search button is clicked", async () => {
		renderSection();
		await triggerSearch();

		expect(getMissingSeriesItemsMock).toHaveBeenCalledTimes(1);
		expect(getMissingSeriesItemsMock).toHaveBeenCalledWith({
			data: { seriesId: SERIES_ID },
		});
	});

	it("removes the search button once a search has been made", async () => {
		renderSection();
		await triggerSearch();

		expect(
			screen.queryByRole("button", { name: "seriesDetails.searchForItems" }),
		).not.toBeInTheDocument();
	});

	it("shows the loading state while the query is pending", async () => {
		getMissingSeriesItemsMock.mockReturnValue(new Promise(() => {}));

		renderSection();
		fireEvent.click(getSearchButton());

		expect(
			await screen.findByText("seriesDetails.missingItemsLoading"),
		).toBeInTheDocument();
		expect(screen.queryByText("The Final Empire")).not.toBeInTheDocument();
	});

	it("renders one card per returned item", async () => {
		renderSection();
		await triggerSearch();

		for (const item of ITEMS) {
			expect(await screen.findByText(item.title)).toBeInTheDocument();
		}
	});

	it("shows the empty state when nothing is missing", async () => {
		getMissingSeriesItemsMock.mockResolvedValue([]);

		renderSection();
		await triggerSearch();

		expect(
			await screen.findByText("seriesDetails.missingItemsEmpty"),
		).toBeInTheDocument();
	});

	it("shows the error state when the query rejects", async () => {
		getMissingSeriesItemsMock.mockRejectedValue(new Error("upstream down"));

		renderSection();
		await triggerSearch();

		expect(
			await screen.findByText("seriesDetails.missingItemsError"),
		).toBeInTheDocument();
	});

	it("drops an added item from the list and invalidates the route", async () => {
		renderSection();
		await triggerSearch();

		fireEvent.click(await screen.findByText("The Final Empire"));

		await waitFor(() => {
			expect(screen.queryByText("The Final Empire")).not.toBeInTheDocument();
		});
		expect(screen.getByText("The Well of Ascension")).toBeInTheDocument();
		expect(screen.getByText("The Hero of Ages")).toBeInTheDocument();
		expect(routerInvalidate).toHaveBeenCalledTimes(1);
	});

	it("falls back to the empty state once the last item is added", async () => {
		getMissingSeriesItemsMock.mockResolvedValue([ITEMS[0]]);

		renderSection();
		await triggerSearch();

		fireEvent.click(await screen.findByText("The Final Empire"));

		expect(
			await screen.findByText("seriesDetails.missingItemsEmpty"),
		).toBeInTheDocument();
	});
});
