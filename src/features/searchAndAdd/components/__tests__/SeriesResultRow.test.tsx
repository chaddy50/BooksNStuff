import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { TooltipProvider } from "#/components/ui/tooltip";
import { MediaItemStatus, MediaItemType } from "#/lib/enums";
import type { LibrarySeriesResult } from "../../types";
import { SeriesResultRow } from "../SeriesResultRow";

vi.mock("react-i18next", () => ({
	useTranslation: () => ({ t: (key: string) => key }),
}));

afterEach(cleanup);

const result: LibrarySeriesResult = {
	kind: "series",
	id: 1,
	name: "The History of Middle-Earth",
	type: MediaItemType.BOOK,
	status: MediaItemStatus.IN_PROGRESS,
	creatorName: null,
	itemCount: 9,
	finishedItemCount: 4,
	coverItems: [
		{ coverImageUrl: "http://example.test/1.jpg", title: "Book 1" },
		{ coverImageUrl: "http://example.test/2.jpg", title: "Book 2" },
	],
};

function renderRow(row: LibrarySeriesResult) {
	return render(
		<TooltipProvider>
			<SeriesResultRow result={row} isHero={false} />
		</TooltipProvider>,
	);
}

describe("SeriesResultRow", () => {
	it("renders the series name, a type badge, and finished-of-total progress text", () => {
		renderRow(result);
		expect(screen.getByText("The History of Middle-Earth")).toBeInTheDocument();
		expect(screen.getByTestId("type-badge")).toBeInTheDocument();
		expect(screen.getByText("4 of 9 finished")).toBeInTheDocument();
	});

	it("renders the dark/translucent status badge, matching MediaItemCard", () => {
		renderRow(result);
		const badge = screen.getByTestId("status-badge");
		expect(badge).toHaveTextContent("status.in_progress");
		expect(badge).toHaveClass("bg-black/60");
	});

	it("renders the shared creator name when present", () => {
		renderRow({ ...result, creatorName: "J.R.R. Tolkien" });
		expect(screen.getByText("J.R.R. Tolkien")).toBeInTheDocument();
	});

	it("omits the creator line when the series has no single shared creator", () => {
		renderRow(result);
		expect(screen.queryByText("J.R.R. Tolkien")).not.toBeInTheDocument();
	});

	it("sizes the cover mosaic the same as an item's cover thumbnail", () => {
		const { container } = renderRow(result);
		const mosaic = container.querySelector(".grid");
		expect(mosaic).toHaveClass("w-10", "h-14");
	});
});
