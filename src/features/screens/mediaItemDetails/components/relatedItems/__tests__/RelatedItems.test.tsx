import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { TooltipProvider } from "#/components/ui/tooltip";
import type { MediaItemDetails } from "#/features/screens/mediaItemDetails/mediaItemDetails";
import { MediaItemStatus, MediaItemType, PurchaseStatus } from "#/lib/enums";
import { RelatedItems } from "../RelatedItems";

vi.mock("react-i18next", () => ({
	useTranslation: () => ({
		t: (key: string, options?: { title?: string }) =>
			options?.title ? `${key} ${options.title}` : key,
	}),
}));

const invalidate = vi.fn();
vi.mock("@tanstack/react-router", () => ({
	useRouter: () => ({ invalidate }),
	Link: ({ children }: { children: React.ReactNode }) => children,
}));

const removeRelatedMediaItem = vi.fn();
vi.mock("#/features/screens/mediaItemDetails/relatedItems", () => ({
	removeRelatedMediaItem: (...args: unknown[]) =>
		removeRelatedMediaItem(...args),
}));

const removeResourceLink = vi.fn();
vi.mock("#/features/screens/mediaItemDetails/resourceLinks", () => ({
	removeResourceLink: (...args: unknown[]) => removeResourceLink(...args),
}));

vi.mock("../AddRelatedItemDialog", () => ({
	AddRelatedItemDialog: ({ isOpen }: { isOpen: boolean }) =>
		isOpen ? <div>item dialog open</div> : null,
}));

vi.mock("../AddRelatedLinkDialog", () => ({
	AddRelatedLinkDialog: ({ isOpen }: { isOpen: boolean }) =>
		isOpen ? <div>link dialog open</div> : null,
}));

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

function buildMediaItemDetails(
	relatedItems: MediaItemDetails["relatedItems"],
	resourceLinks: MediaItemDetails["resourceLinks"] = [],
): MediaItemDetails {
	return { id: 1, relatedItems, resourceLinks } as unknown as MediaItemDetails;
}

function renderRelatedItems(
	relatedItems: MediaItemDetails["relatedItems"],
	resourceLinks: MediaItemDetails["resourceLinks"] = [],
) {
	return render(
		<TooltipProvider>
			<RelatedItems
				mediaItemDetails={buildMediaItemDetails(relatedItems, resourceLinks)}
			/>
		</TooltipProvider>,
	);
}

function openAddDropdown() {
	fireEvent.pointerDown(
		screen.getByRole("button", { name: /relatedItems\.addButton/ }),
		{ button: 0 },
	);
}

describe("RelatedItems", () => {
	it("renders a de-emphasized 'Related' heading", () => {
		renderRelatedItems([]);

		const heading = screen.getByRole("heading", {
			name: "relatedItems.title",
		});

		expect(heading).not.toHaveClass("text-lg", "font-semibold");
	});

	it("shows the empty message when there are no related items", () => {
		renderRelatedItems([]);

		expect(screen.getByText("relatedItems.empty")).toBeInTheDocument();
	});

	it("renders a remove control for each related item", () => {
		renderRelatedItems([
			{
				id: 2,
				title: "Dune (1984 film)",
				type: MediaItemType.MOVIE,
				coverImageUrl: null,
				status: MediaItemStatus.BACKLOG,
				purchaseStatus: PurchaseStatus.NOT_PURCHASED,
				expectedReleaseDate: null,
				rating: 0,
				progressPercent: null,
			},
		]);

		expect(
			screen.getByLabelText("relatedItems.remove Dune (1984 film)"),
		).toBeInTheDocument();
		expect(screen.queryByText("relatedItems.empty")).not.toBeInTheDocument();
	});

	it("removes the item and refreshes the page when its remove control is clicked", async () => {
		renderRelatedItems([
			{
				id: 2,
				title: "Dune (1984 film)",
				type: MediaItemType.MOVIE,
				coverImageUrl: null,
				status: MediaItemStatus.BACKLOG,
				purchaseStatus: PurchaseStatus.NOT_PURCHASED,
				expectedReleaseDate: null,
				rating: 0,
				progressPercent: null,
			},
		]);

		fireEvent.click(
			screen.getByLabelText("relatedItems.remove Dune (1984 film)"),
		);

		await vi.waitFor(() => {
			expect(removeRelatedMediaItem).toHaveBeenCalledWith({
				data: { mediaItemId: 1, relatedMediaItemId: 2 },
			});
			expect(invalidate).toHaveBeenCalled();
		});
	});

	it("opens the Add Related Item dialog when the dropdown's Item option is selected", () => {
		renderRelatedItems([]);
		openAddDropdown();

		fireEvent.click(screen.getByText("relatedItems.addItemOption"));

		expect(screen.getByText("item dialog open")).toBeInTheDocument();
		expect(screen.queryByText("link dialog open")).not.toBeInTheDocument();
	});

	it("opens the Add Related Link dialog when the dropdown's Link option is selected", () => {
		renderRelatedItems([]);
		openAddDropdown();

		fireEvent.click(screen.getByText("relatedItems.addLinkOption"));

		expect(screen.getByText("link dialog open")).toBeInTheDocument();
		expect(screen.queryByText("item dialog open")).not.toBeInTheDocument();
	});

	it("does not render a resource-link group when there are no resource links", () => {
		renderRelatedItems([], []);

		expect(screen.queryByRole("link")).not.toBeInTheDocument();
	});

	it("renders a card for each resource link", () => {
		renderRelatedItems(
			[],
			[{ id: 10, url: "https://newyorker.com/darcy", title: "Darcy essay" }],
		);

		expect(screen.getByText("Darcy essay")).toBeInTheDocument();
		expect(screen.getByRole("link")).toHaveAttribute(
			"href",
			"https://newyorker.com/darcy",
		);
	});

	it("removes a resource link and refreshes the page when its remove control is clicked", async () => {
		renderRelatedItems(
			[],
			[{ id: 10, url: "https://newyorker.com/darcy", title: "Darcy essay" }],
		);

		fireEvent.click(
			screen.getByLabelText("relatedItems.removeLink Darcy essay"),
		);

		await vi.waitFor(() => {
			expect(removeResourceLink).toHaveBeenCalledWith({
				data: { mediaItemId: 1, resourceLinkId: 10 },
			});
			expect(invalidate).toHaveBeenCalled();
		});
	});
});
