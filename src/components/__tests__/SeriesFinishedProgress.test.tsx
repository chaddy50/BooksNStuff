import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { SeriesFinishedProgress } from "#/components/SeriesFinishedProgress";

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
	});

	it("shows no marker glyph by default", () => {
		render(<SeriesFinishedProgress finishedItemCount={4} itemCount={7} />);

		expect(screen.queryByText("?")).not.toBeInTheDocument();
		expect(screen.queryByText("X")).not.toBeInTheDocument();
	});

	it("adds the ? marker as an extra segment, not tacked onto the last item segment", () => {
		render(
			<SeriesFinishedProgress
				finishedItemCount={4}
				itemCount={7}
				marker="unknown"
			/>,
		);

		const progressbar = screen.getByRole("progressbar");
		const segments = progressbar.children;
		expect(segments).toHaveLength(8);
		expect(segments[0]).toHaveClass("bg-[#a855f7]");
		expect(segments[3]).toHaveClass("bg-[#a855f7]");
		expect(segments[4]).toHaveClass("bg-secondary");
		expect(segments[6]).toHaveClass("bg-secondary");
		expect(segments[6]).not.toContainElement(screen.getByText("?"));
		expect(segments[7]).toContainElement(screen.getByText("?"));
	});

	it("shows only the finished items plus one marker segment for a dropped series, not the full item count", () => {
		render(
			<SeriesFinishedProgress
				finishedItemCount={4}
				itemCount={9}
				marker="dropped"
			/>,
		);

		const progressbar = screen.getByRole("progressbar");
		const segments = progressbar.children;
		expect(segments).toHaveLength(5);
		expect(segments[0]).toHaveClass("bg-[#a855f7]");
		expect(segments[3]).toHaveClass("bg-[#a855f7]");
		expect(segments[4]).toContainElement(screen.getByText("X"));
		expect(progressbar).toHaveAttribute("aria-valuenow", "4");
		expect(progressbar).toHaveAttribute("aria-valuemax", "9");
	});

	it("shows only the marker segment for a dropped series with nothing finished", () => {
		render(
			<SeriesFinishedProgress
				finishedItemCount={0}
				itemCount={5}
				marker="dropped"
			/>,
		);

		const segments = screen.getByRole("progressbar").children;
		expect(segments).toHaveLength(1);
		expect(segments[0]).toContainElement(screen.getByText("X"));
	});

	it("consolidates many finished items into one filled segment for a dropped series", () => {
		render(
			<SeriesFinishedProgress
				finishedItemCount={15}
				itemCount={20}
				marker="dropped"
			/>,
		);

		const segments = screen.getByRole("progressbar").children;
		expect(segments).toHaveLength(2);
		expect(segments[0]).toHaveClass("bg-[#a855f7]");
		expect(segments[1]).toContainElement(screen.getByText("X"));
		expect(segments[1]).toHaveClass("w-1/4", "shrink-0");
		expect(segments[1]).not.toHaveClass("flex-1");
	});

	it("renders the marker glyph larger than the bar, bold, and dark gray rather than black", () => {
		render(
			<SeriesFinishedProgress
				finishedItemCount={4}
				itemCount={7}
				marker="unknown"
			/>,
		);

		const glyph = screen.getByText("?");
		expect(glyph).toHaveClass("text-[11px]", "font-bold", "text-gray-700");
		expect(glyph).not.toHaveClass("text-[9px]", "text-foreground");
	});

	it("adds a marker segment after the continuous bar for more than 10 items", () => {
		render(
			<SeriesFinishedProgress
				finishedItemCount={3}
				itemCount={12}
				marker="unknown"
			/>,
		);

		const progressbar = screen.getByRole("progressbar");
		expect(progressbar.children).toHaveLength(2);
		expect(progressbar.children[1]).toContainElement(screen.getByText("?"));
		expect(progressbar.children[1]).toHaveClass("w-1/4", "shrink-0");
		expect(progressbar.children[1]).not.toHaveClass("flex-1");
	});

	it("adds no extra segment for more than 10 items when there is no marker", () => {
		render(<SeriesFinishedProgress finishedItemCount={3} itemCount={12} />);

		expect(screen.getByRole("progressbar").children).toHaveLength(1);
	});

	it("renders a dedicated second segment for the marker on a single-item ongoing series", () => {
		render(
			<SeriesFinishedProgress
				finishedItemCount={0}
				itemCount={1}
				marker="unknown"
			/>,
		);

		const segments = screen.getByRole("progressbar").children;
		expect(segments).toHaveLength(2);
		expect(segments[0]).not.toContainElement(screen.getByText("?"));
		expect(segments[1]).toContainElement(screen.getByText("?"));
		expect(segments[0]).toHaveClass("bg-secondary");
	});

	it("still shows the single item's own fill state next to the marker segment", () => {
		render(
			<SeriesFinishedProgress
				finishedItemCount={1}
				itemCount={1}
				marker="dropped"
			/>,
		);

		const segments = screen.getByRole("progressbar").children;
		expect(segments[0]).toHaveClass("bg-[#a855f7]");
		expect(segments[1]).toContainElement(screen.getByText("X"));
	});

	it("renders only one segment for a single-item series with no marker", () => {
		render(<SeriesFinishedProgress finishedItemCount={0} itemCount={1} />);

		expect(screen.getByRole("progressbar").children).toHaveLength(1);
	});
});
