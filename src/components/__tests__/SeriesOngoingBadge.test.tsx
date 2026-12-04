import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SeriesOngoingBadge } from "#/components/SeriesOngoingBadge";

vi.mock("react-i18next", () => ({
	useTranslation: () => ({ t: (key: string) => key }),
}));

afterEach(cleanup);

describe("SeriesOngoingBadge", () => {
	it("renders the Ongoing badge when isOngoing is true", () => {
		render(<SeriesOngoingBadge isOngoing={true} />);

		expect(screen.getByText("seriesDetails.ongoing")).toBeInTheDocument();
	});

	it("renders nothing when isOngoing is false", () => {
		const { container } = render(<SeriesOngoingBadge isOngoing={false} />);

		expect(container).toBeEmptyDOMElement();
	});
});
