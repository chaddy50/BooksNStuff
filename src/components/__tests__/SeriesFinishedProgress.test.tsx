import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SeriesFinishedProgress } from "#/components/SeriesFinishedProgress";

vi.mock("react-i18next", () => ({
	useTranslation: () => ({ t: (key: string) => key }),
}));

afterEach(cleanup);

describe("SeriesFinishedProgress", () => {
	it("renders nothing when the series has no items", () => {
		const { container } = render(
			<SeriesFinishedProgress finishedItemCount={0} itemCount={0} />,
		);

		expect(container).toBeEmptyDOMElement();
	});

	it("renders one segment per item, filling only the finished ones", () => {
		render(<SeriesFinishedProgress finishedItemCount={4} itemCount={7} />);

		const progressbar = screen.getByRole("progressbar");
		const segments = progressbar.children;
		expect(segments).toHaveLength(7);
		expect(segments[0]).toHaveClass("bg-[#a855f7]");
		expect(segments[3]).toHaveClass("bg-[#a855f7]");
		expect(segments[4]).toHaveClass("bg-secondary");
		expect(segments[6]).toHaveClass("bg-secondary");
		expect(screen.getByText("4 / 7")).toBeInTheDocument();
		expect(progressbar).toHaveAttribute("aria-valuenow", "4");
		expect(progressbar).toHaveAttribute("aria-valuemax", "7");
	});

	it("fills every segment when the series is fully finished", () => {
		render(<SeriesFinishedProgress finishedItemCount={3} itemCount={3} />);

		const segments = screen.getByRole("progressbar").children;
		expect(segments).toHaveLength(3);
		for (const segment of segments) {
			expect(segment).toHaveClass("bg-[#a855f7]");
		}
	});

	it("still renders one segment per item at exactly 10 items", () => {
		render(<SeriesFinishedProgress finishedItemCount={4} itemCount={10} />);

		expect(screen.getByRole("progressbar").children).toHaveLength(10);
	});

	it("renders a single continuous bar instead of segments once there are more than 10 items", () => {
		render(<SeriesFinishedProgress finishedItemCount={3} itemCount={12} />);

		const progressbar = screen.getByRole("progressbar");
		expect(progressbar.children).toHaveLength(1);
		const track = progressbar.children[0] as HTMLElement;
		expect(track.children).toHaveLength(1);
		expect(track.children[0]).toHaveStyle({ width: "25%" });
		expect(progressbar).toHaveAttribute("aria-valuenow", "3");
		expect(progressbar).toHaveAttribute("aria-valuemax", "12");
		expect(screen.getByText("3 / 12")).toBeInTheDocument();
	});
});
