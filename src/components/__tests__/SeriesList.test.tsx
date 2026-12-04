import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SeriesList } from "#/components/SeriesList";
import { TooltipProvider } from "#/components/ui/tooltip";
import { MediaItemStatus, MediaItemType } from "#/lib/enums";

vi.mock("react-i18next", () => ({
	useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock("@tanstack/react-router", () => ({
	Link: ({
		children,
		className,
	}: {
		children: React.ReactNode;
		className?: string;
	}) => (
		<a href="/series/1" className={className}>
			{children}
		</a>
	),
}));

interface SeriesListItem {
	id: number;
	name: string;
	type: MediaItemType;
	status: MediaItemStatus;
	isComplete: boolean;
	itemCount: number;
	finishedItemCount: number;
	coverItems: { coverImageUrl: string | null; title: string }[];
}

function makeItem(overrides: Partial<SeriesListItem> = {}): SeriesListItem {
	return {
		id: 1,
		name: "The Chronicles of Narnia",
		type: MediaItemType.BOOK,
		status: MediaItemStatus.BACKLOG,
		isComplete: false,
		itemCount: 7,
		finishedItemCount: 4,
		coverItems: [],
		...overrides,
	};
}

function renderSeriesList(items: SeriesListItem[]) {
	return render(
		<TooltipProvider>
			<SeriesList items={items} />
		</TooltipProvider>,
	);
}

afterEach(cleanup);

describe("SeriesList", () => {
	it("shows an empty state when there are no items", () => {
		renderSeriesList([]);

		expect(screen.getByText("views.empty")).toBeInTheDocument();
	});

	it("renders one card per item", () => {
		renderSeriesList([
			makeItem({ id: 1, name: "The Chronicles of Narnia" }),
			makeItem({ id: 2, name: "Alan Wake" }),
			makeItem({ id: 3, name: "The Banner Saga" }),
		]);

		expect(screen.getByText("The Chronicles of Narnia")).toBeInTheDocument();
		expect(screen.getByText("Alan Wake")).toBeInTheDocument();
		expect(screen.getByText("The Banner Saga")).toBeInTheDocument();
	});
});
