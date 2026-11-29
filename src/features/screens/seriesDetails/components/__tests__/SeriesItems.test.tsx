import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SeriesItems } from "#/features/screens/seriesDetails/components/SeriesItems";

vi.mock("react-i18next", () => ({
	useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock("#/components/MediaItemCard", () => ({
	MediaItemCard: () => <div />,
}));

afterEach(cleanup);

describe("SeriesItems", () => {
	it("renders an uppercase, muted section heading", () => {
		render(<SeriesItems items={[]} />);

		const heading = screen.getByRole("heading", {
			name: "seriesDetails.items",
		});
		expect(heading).toHaveClass("uppercase", "text-muted-foreground");
	});
});
