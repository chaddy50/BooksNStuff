import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MissingSeriesItemsResults } from "#/features/screens/seriesDetails/components/MissingSeriesItemsResults";
import type { MissingSeriesItem } from "#/features/screens/seriesDetails/seriesDetails";
import { MediaItemType } from "#/lib/enums";

vi.mock("react-i18next", () => ({
	useTranslation: () => ({ t: (key: string) => key }),
}));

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

function buildItem(externalId: string, title: string): MissingSeriesItem {
	return {
		externalId,
		externalSource: "hardcover",
		type: MediaItemType.BOOK,
		title,
		metadata: {},
	};
}

afterEach(cleanup);

describe("MissingSeriesItemsResults", () => {
	it("shows the loading state while isLoading is true", () => {
		render(
			<MissingSeriesItemsResults
				isLoading={true}
				isError={false}
				missingItems={undefined}
				onAdded={vi.fn()}
			/>,
		);

		expect(
			screen.getByText("seriesDetails.missingItemsLoading"),
		).toBeInTheDocument();
	});

	it("shows the error state when isError is true", () => {
		render(
			<MissingSeriesItemsResults
				isLoading={false}
				isError={true}
				missingItems={undefined}
				onAdded={vi.fn()}
			/>,
		);

		expect(
			screen.getByText("seriesDetails.missingItemsError"),
		).toBeInTheDocument();
	});

	it("shows the empty state when there are no missing items", () => {
		render(
			<MissingSeriesItemsResults
				isLoading={false}
				isError={false}
				missingItems={[]}
				onAdded={vi.fn()}
			/>,
		);

		expect(
			screen.getByText("seriesDetails.missingItemsEmpty"),
		).toBeInTheDocument();
	});

	it("renders one card per missing item and forwards onAdded", () => {
		const onAdded = vi.fn();
		const item = buildItem("1", "The Final Empire");
		render(
			<MissingSeriesItemsResults
				isLoading={false}
				isError={false}
				missingItems={[item]}
				onAdded={onAdded}
			/>,
		);

		fireEvent.click(screen.getByText("The Final Empire"));

		expect(onAdded).toHaveBeenCalledWith(item);
	});
});
