import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { TooltipProvider } from "#/components/ui/tooltip";
import { MediaItemStatus, MediaItemType } from "#/lib/enums";
import type { LibraryTitleResult } from "../../types";
import { TitleResultRow } from "../TitleResultRow";

vi.mock("react-i18next", () => ({
	useTranslation: () => ({ t: (key: string) => key }),
}));

afterEach(cleanup);

const result: LibraryTitleResult = {
	kind: "title",
	id: 1,
	title: "Severance",
	type: MediaItemType.TV_SHOW,
	status: MediaItemStatus.IN_PROGRESS,
	coverImageUrl: "http://example.test/cover.jpg",
	creatorName: null,
	releaseDate: null,
	seriesName: null,
	seriesBookNumber: null,
};

function renderRow(row: LibraryTitleResult) {
	return render(
		<TooltipProvider>
			<TitleResultRow result={row} isHero={false} />
		</TooltipProvider>,
	);
}

describe("TitleResultRow", () => {
	it("renders the title and a type badge", () => {
		renderRow(result);
		expect(screen.getByText("Severance")).toBeInTheDocument();
		expect(screen.getByTestId("type-badge")).toBeInTheDocument();
	});

	it("renders the dark/translucent status badge, matching MediaItemCard, not the colorful hue-coded pill", () => {
		renderRow(result);
		const badge = screen.getByTestId("status-badge");
		expect(badge).toHaveTextContent("status.in_progress");
		expect(badge).toHaveClass("bg-black/60");
		expect(badge).not.toHaveClass("bg-blue-600");
	});

	it("does not render a status badge as a nested button, since the whole row is already clickable", () => {
		renderRow(result);
		expect(screen.getByTestId("status-badge").tagName).toBe("SPAN");
	});

	it("renders the creator name when present", () => {
		renderRow({ ...result, creatorName: "Ben Stiller" });
		expect(screen.getByText("Ben Stiller")).toBeInTheDocument();
	});

	it("omits the creator line when absent", () => {
		renderRow(result);
		expect(screen.queryByText("Ben Stiller")).not.toBeInTheDocument();
	});

	it("renders the release year and series label when present", () => {
		renderRow({
			...result,
			releaseDate: "2022-02-18",
			seriesName: "Severance",
			seriesBookNumber: "1",
		});
		expect(screen.getByText("2022 · Severance #1")).toBeInTheDocument();
	});

	it("falls back to a placeholder when there is no cover image", () => {
		renderRow({ ...result, coverImageUrl: null });
		expect(screen.getByText("?")).toBeInTheDocument();
	});
});
