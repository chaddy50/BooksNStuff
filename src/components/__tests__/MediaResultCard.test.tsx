import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MediaItemType } from "#/lib/enums";
import { MediaResultCard } from "../MediaResultCard";
import { TooltipProvider } from "../ui/tooltip";

vi.mock("react-i18next", () => ({
	useTranslation: () => ({ t: (key: string) => key }),
}));

afterEach(cleanup);

function renderCard(
	overrides: Partial<Parameters<typeof MediaResultCard>[0]> = {},
) {
	return render(
		<TooltipProvider>
			<MediaResultCard
				title="Severance"
				coverImageUrl={undefined}
				creator={undefined}
				year={undefined}
				series={undefined}
				type={MediaItemType.TV_SHOW}
				action={<span>action slot</span>}
				{...overrides}
			/>
		</TooltipProvider>,
	);
}

describe("MediaResultCard", () => {
	it("renders the title and a type badge", () => {
		renderCard();
		expect(screen.getByText("Severance")).toBeInTheDocument();
		expect(screen.getByTestId("type-badge")).toBeInTheDocument();
	});

	it("renders whatever action node is passed in", () => {
		renderCard({ action: <button type="button">Add</button> });
		expect(screen.getByRole("button", { name: "Add" })).toBeInTheDocument();
	});

	it("renders the creator line when present", () => {
		renderCard({ creator: "Ben Stiller" });
		expect(screen.getByText("Ben Stiller")).toBeInTheDocument();
	});

	it("omits the creator line when absent", () => {
		renderCard();
		expect(screen.queryByText("Ben Stiller")).not.toBeInTheDocument();
	});

	it("combines year and series into one line", () => {
		renderCard({ year: "2022", series: "Severance #1" });
		expect(screen.getByText("2022 · Severance #1")).toBeInTheDocument();
	});

	it("falls back to a placeholder when there is no cover image", () => {
		renderCard({ coverImageUrl: undefined });
		expect(screen.getByText("?")).toBeInTheDocument();
	});

	// Callers differ in whether their own wrapper is a flex container (the add
	// section's SearchResult) or a plain block button (the library section's
	// row button). A flex item doesn't stretch to the row's full width by
	// default, so without this the action slot ends up hugging the text
	// instead of sitting flush against the row's right edge.
	it("stretches to the full width of its container regardless of whether the parent is a flex or block context", () => {
		const { container } = renderCard();
		const root = container.querySelector(".flex.items-center.gap-3");
		expect(root).toHaveClass("w-full");
	});
});
