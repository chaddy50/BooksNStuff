import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SeriesDetailsOverview } from "#/features/screens/seriesDetails/components/SeriesDetailsOverview";
import type { SeriesDetails } from "#/features/screens/seriesDetails/seriesDetails";
import { MediaItemStatus, MediaItemType } from "#/lib/enums";

vi.mock("react-i18next", () => ({
	useTranslation: () => ({ t: (key: string) => key }),
}));

function buildSeriesDetails(
	overrides: Partial<SeriesDetails> = {},
): SeriesDetails {
	return {
		id: 1,
		name: "The Expanse",
		type: MediaItemType.BOOK,
		status: MediaItemStatus.BACKLOG,
		rating: 0,
		description: null,
		isComplete: false,
		nextItemStatus: null,
		items: [],
		...overrides,
	} as SeriesDetails;
}

afterEach(cleanup);

describe("SeriesDetailsOverview", () => {
	it("renders a DETAILS heading and the description", () => {
		render(
			<SeriesDetailsOverview
				seriesDetails={buildSeriesDetails({
					description: "A sprawling space opera.",
				})}
			/>,
		);

		expect(
			screen.getByRole("heading", { name: "seriesDetails.details" }),
		).toBeInTheDocument();
		expect(screen.getByText("A sprawling space opera.")).toBeInTheDocument();
	});

	it("renders nothing when there is no description", () => {
		const { container } = render(
			<SeriesDetailsOverview
				seriesDetails={buildSeriesDetails({ description: null })}
			/>,
		);

		expect(container).toBeEmptyDOMElement();
	});
});
