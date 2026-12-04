import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SeriesCard } from "#/components/SeriesCard";
import { TooltipProvider } from "#/components/ui/tooltip";
import { MediaItemStatus, MediaItemType } from "#/lib/enums";

vi.mock("react-i18next", () => ({
	useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock("@tanstack/react-router", () => ({
	Link: ({
		to,
		params,
		className,
		children,
	}: {
		to: string;
		params?: { seriesId?: string };
		className?: string;
		children: React.ReactNode;
	}) => (
		<a
			href={to.replace("$seriesId", params?.seriesId ?? "")}
			className={className}
		>
			{children}
		</a>
	),
}));

type SeriesCardItem = {
	id: number;
	name: string;
	type: MediaItemType;
	status: MediaItemStatus;
	isComplete: boolean;
	itemCount: number;
	finishedItemCount: number;
	coverItems: { coverImageUrl: string | null; title: string }[];
};

function makeSeries(overrides: Partial<SeriesCardItem> = {}): SeriesCardItem {
	return {
		id: 1,
		name: "The Chronicles of Narnia",
		type: MediaItemType.BOOK,
		status: MediaItemStatus.BACKLOG,
		isComplete: true,
		itemCount: 7,
		finishedItemCount: 4,
		coverItems: [],
		...overrides,
	};
}

function renderSeriesCard(series: SeriesCardItem) {
	return render(
		<TooltipProvider>
			<SeriesCard series={series} />
		</TooltipProvider>,
	);
}

afterEach(cleanup);

describe("SeriesCard", () => {
	it("renders the series name and links to the series' details page", () => {
		renderSeriesCard(makeSeries({ id: 42, name: "Alan Wake" }));

		expect(screen.getByText("Alan Wake")).toBeInTheDocument();
		expect(screen.getByRole("link")).toHaveAttribute("href", "/series/42");
	});

	it("does not render a status badge for a Backlog series", () => {
		renderSeriesCard(makeSeries({ status: MediaItemStatus.BACKLOG }));

		expect(screen.queryByTestId("status-badge")).not.toBeInTheDocument();
	});

	it("renders a status badge, overlaid on the artwork, showing the series' overall status", () => {
		renderSeriesCard(makeSeries({ status: MediaItemStatus.IN_PROGRESS }));

		const statusBadge = screen.getByTestId("status-badge");
		expect(statusBadge).toHaveTextContent("status.in_progress");
		expect(statusBadge.closest(".absolute")).toBeInTheDocument();
	});

	it("renders a TypeBadge, overlaid on the artwork, for the series' type", () => {
		renderSeriesCard(makeSeries({ type: MediaItemType.VIDEO_GAME }));

		const typeBadge = screen.getByTestId("type-badge");
		expect(typeBadge).toBeInTheDocument();
		expect(typeBadge.closest(".absolute")).toBeInTheDocument();
	});

	it("shows an unknown-progress marker for an ongoing series", () => {
		renderSeriesCard(makeSeries({ isComplete: false }));

		expect(screen.getByText("?")).toBeInTheDocument();
	});

	it("shows no marker for a complete series", () => {
		renderSeriesCard(makeSeries({ isComplete: true }));

		expect(screen.queryByText("?")).not.toBeInTheDocument();
		expect(screen.queryByText("X")).not.toBeInTheDocument();
	});

	it("shows a dropped marker, taking priority over the ongoing marker", () => {
		renderSeriesCard(
			makeSeries({ status: MediaItemStatus.DROPPED, isComplete: false }),
		);

		expect(screen.getByText("X")).toBeInTheDocument();
		expect(screen.queryByText("?")).not.toBeInTheDocument();
	});

	it("contains rather than stretches the cover for a podcast series", () => {
		const { container } = renderSeriesCard(
			makeSeries({
				type: MediaItemType.PODCAST,
				coverItems: [{ coverImageUrl: "/show.jpg", title: "Episode 1" }],
			}),
		);

		expect(container.querySelector("img")).toHaveClass("object-contain");
	});
});
