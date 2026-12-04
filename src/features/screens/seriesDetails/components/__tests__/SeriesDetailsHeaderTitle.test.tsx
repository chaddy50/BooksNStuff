import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TooltipProvider } from "#/components/ui/tooltip";
import { SeriesDetailsHeaderTitle } from "#/features/screens/seriesDetails/components/SeriesDetailsHeaderTitle";
import { MediaItemType } from "#/lib/enums";

vi.mock("react-i18next", () => ({
	useTranslation: () => ({ t: (key: string) => key }),
}));

function renderTitle(isOngoing: boolean) {
	return render(
		<TooltipProvider>
			<SeriesDetailsHeaderTitle
				seriesDetails={{
					name: "The Dark Tower",
					type: MediaItemType.BOOK,
					isOngoing,
				}}
			/>
		</TooltipProvider>,
	);
}

afterEach(cleanup);

describe("SeriesDetailsHeaderTitle", () => {
	it("renders the series name, type badge, and ongoing badge", () => {
		renderTitle(true);

		expect(
			screen.getByRole("heading", { name: "The Dark Tower" }),
		).toBeInTheDocument();
		expect(screen.getByTestId("type-badge")).toBeInTheDocument();
		expect(screen.getByText("seriesDetails.ongoing")).toBeInTheDocument();
	});

	it("renders no ongoing badge when the series isn't marked Ongoing", () => {
		renderTitle(false);

		expect(screen.queryByText("seriesDetails.ongoing")).not.toBeInTheDocument();
	});

	it("reserves space for the edit button via the title row", () => {
		renderTitle(true);

		expect(
			screen.getByRole("heading", { name: "The Dark Tower" }).parentElement,
		).toHaveClass("pr-10");
	});
});
