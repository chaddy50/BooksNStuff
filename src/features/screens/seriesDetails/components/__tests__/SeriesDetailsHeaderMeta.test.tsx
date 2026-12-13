import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SeriesDetailsHeaderMeta } from "#/features/screens/seriesDetails/components/SeriesDetailsHeaderMeta";
import type { SeriesItem } from "#/features/screens/seriesDetails/seriesDetails";
import { MediaItemStatus, MediaItemType, PurchaseStatus } from "#/lib/enums";

vi.mock("react-i18next", () => ({
	useTranslation: () => ({
		t: (key: string, options?: Record<string, unknown>) =>
			options ? `${key}:${JSON.stringify(options)}` : key,
	}),
}));

vi.mock("@tanstack/react-router", () => ({
	Link: ({ children, to }: { children: React.ReactNode; to: string }) => (
		<a href={to}>{children}</a>
	),
}));

function makeItem(overrides: Partial<SeriesItem> = {}): SeriesItem {
	return {
		id: 1,
		status: MediaItemStatus.BACKLOG,
		purchaseStatus: PurchaseStatus.NOT_PURCHASED,
		expectedReleaseDate: null,
		title: "Item",
		type: MediaItemType.BOOK,
		coverImageUrl: null,
		metadata: {},
		creatorId: null,
		creatorName: null,
		creators: [],
		rating: 0,
		completedAt: null,
		progressPercent: null,
		...overrides,
	} as SeriesItem;
}

afterEach(cleanup);

describe("SeriesDetailsHeaderMeta", () => {
	it("renders the shared creator as a link when every item shares one creator", () => {
		render(
			<SeriesDetailsHeaderMeta
				items={[
					makeItem({ creators: [{ id: 7, name: "Stephen King" }] }),
					makeItem({ id: 2, creators: [{ id: 7, name: "Stephen King" }] }),
				]}
			/>,
		);

		expect(screen.getByRole("link", { name: "Stephen King" })).toHaveAttribute(
			"href",
			"/creator/$creatorId",
		);
	});

	it("renders no creator link when items don't share one creator", () => {
		render(
			<SeriesDetailsHeaderMeta
				items={[
					makeItem({ creators: [{ id: 7, name: "Stephen King" }] }),
					makeItem({ id: 2, creators: [{ id: 8, name: "Someone Else" }] }),
				]}
			/>,
		);

		expect(screen.queryByRole("link")).not.toBeInTheDocument();
	});

	it("renders every shared creator as its own link, joined naturally", () => {
		const fletcher = { id: 1, name: "John Fletcher" };
		const shakespeare = { id: 2, name: "William Shakespeare" };
		render(
			<SeriesDetailsHeaderMeta
				items={[
					makeItem({ creators: [fletcher, shakespeare] }),
					makeItem({ id: 2, creators: [fletcher, shakespeare] }),
				]}
			/>,
		);

		expect(
			screen.getByRole("link", { name: "John Fletcher" }),
		).toBeInTheDocument();
		expect(
			screen.getByRole("link", { name: "William Shakespeare" }),
		).toBeInTheDocument();
	});

	it("renders the item count", () => {
		render(
			<SeriesDetailsHeaderMeta items={[makeItem(), makeItem({ id: 2 })]} />,
		);

		expect(
			screen.getByText('seriesDetails.itemCount:{"count":2}'),
		).toBeInTheDocument();
	});
});
