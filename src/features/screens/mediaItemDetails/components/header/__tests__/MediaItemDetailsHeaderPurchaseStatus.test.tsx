import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MediaItemDetails } from "#/features/screens/mediaItemDetails/mediaItemDetails";
import { PurchaseStatus } from "#/lib/enums";
import { MediaItemDetailsHeaderPurchaseStatus } from "../MediaItemDetailsHeaderPurchaseStatus";

vi.mock("react-i18next", () => ({
	useTranslation: () => ({ t: (key: string) => key }),
}));

const invalidate = vi.fn();
vi.mock("@tanstack/react-router", () => ({
	useRouter: () => ({ invalidate }),
}));

vi.mock("#/features/screens/mediaItemDetails/mediaItemDetails", () => ({
	setPurchaseStatus: vi.fn<() => Promise<void>>().mockResolvedValue(),
}));

const toast = vi.fn();
vi.mock("#/components/hooks/useToast", () => ({
	useToast: () => ({ toast }),
}));

function makeMediaItemDetails(
	overrides: Record<string, unknown> = {},
): MediaItemDetails {
	return {
		id: 1,
		purchaseStatus: PurchaseStatus.PURCHASED,
		...overrides,
	} as unknown as MediaItemDetails;
}

afterEach(cleanup);
beforeEach(() => vi.clearAllMocks());

function openMenu(trigger: HTMLElement) {
	fireEvent.pointerDown(trigger, { button: 0, pointerId: 1 });
	fireEvent.pointerUp(trigger, { button: 0, pointerId: 1 });
	fireEvent.click(trigger);
}

describe("MediaItemDetailsHeaderPurchaseStatus", () => {
	it("renders the trigger with the current status's translated label", () => {
		render(
			<MediaItemDetailsHeaderPurchaseStatus
				mediaItemDetails={makeMediaItemDetails({
					purchaseStatus: PurchaseStatus.WANT_TO_BUY,
				})}
			/>,
		);

		expect(screen.getByTestId("purchase-status-trigger")).toHaveTextContent(
			"purchaseStatus.want_to_buy",
		);
	});

	it("calls setPurchaseStatus and invalidates the router after picking a different status", async () => {
		render(
			<MediaItemDetailsHeaderPurchaseStatus
				mediaItemDetails={makeMediaItemDetails({
					purchaseStatus: PurchaseStatus.NOT_PURCHASED,
				})}
			/>,
		);

		openMenu(screen.getByTestId("purchase-status-trigger"));
		fireEvent.click(screen.getByText("purchaseStatus.purchased"));

		const { setPurchaseStatus } = await import(
			"#/features/screens/mediaItemDetails/mediaItemDetails"
		);
		await vi.waitFor(() => expect(invalidate).toHaveBeenCalled());
		expect(setPurchaseStatus).toHaveBeenCalledWith({
			data: { mediaItemId: 1, purchaseStatus: PurchaseStatus.PURCHASED },
		});
	});

	it("offers Free as a selectable option and persists it", async () => {
		render(
			<MediaItemDetailsHeaderPurchaseStatus
				mediaItemDetails={makeMediaItemDetails({
					purchaseStatus: PurchaseStatus.NOT_PURCHASED,
				})}
			/>,
		);

		openMenu(screen.getByTestId("purchase-status-trigger"));
		fireEvent.click(screen.getByText("purchaseStatus.free"));

		const { setPurchaseStatus } = await import(
			"#/features/screens/mediaItemDetails/mediaItemDetails"
		);
		await vi.waitFor(() => expect(invalidate).toHaveBeenCalled());
		expect(setPurchaseStatus).toHaveBeenCalledWith({
			data: { mediaItemId: 1, purchaseStatus: PurchaseStatus.FREE },
		});
	});

	it("does not call setPurchaseStatus when re-selecting the current status", async () => {
		render(
			<MediaItemDetailsHeaderPurchaseStatus
				mediaItemDetails={makeMediaItemDetails({
					purchaseStatus: PurchaseStatus.PURCHASED,
				})}
			/>,
		);

		openMenu(screen.getByTestId("purchase-status-trigger"));
		fireEvent.click(screen.getAllByText("purchaseStatus.purchased")[1]);

		const { setPurchaseStatus } = await import(
			"#/features/screens/mediaItemDetails/mediaItemDetails"
		);
		expect(setPurchaseStatus).not.toHaveBeenCalled();
		expect(invalidate).not.toHaveBeenCalled();
	});

	it("gives the Free status the same icon color as Purchased", () => {
		const { container: freeContainer } = render(
			<MediaItemDetailsHeaderPurchaseStatus
				mediaItemDetails={makeMediaItemDetails({
					purchaseStatus: PurchaseStatus.FREE,
				})}
			/>,
		);
		const { container: purchasedContainer } = render(
			<MediaItemDetailsHeaderPurchaseStatus
				mediaItemDetails={makeMediaItemDetails({
					purchaseStatus: PurchaseStatus.PURCHASED,
				})}
			/>,
		);

		const freeIconClass = freeContainer
			.querySelector('[data-testid="purchase-status-trigger"] svg')
			?.getAttribute("class");
		const purchasedIconClass = purchasedContainer
			.querySelector('[data-testid="purchase-status-trigger"] svg')
			?.getAttribute("class");

		expect(freeIconClass).toMatch(/\btext-green-600\b/);
		expect(freeIconClass).toBe(purchasedIconClass);
	});

	it("shows a destructive toast when setPurchaseStatus fails", async () => {
		const { setPurchaseStatus } = await import(
			"#/features/screens/mediaItemDetails/mediaItemDetails"
		);
		vi.mocked(setPurchaseStatus).mockRejectedValueOnce(
			new Error("Network error"),
		);

		render(
			<MediaItemDetailsHeaderPurchaseStatus
				mediaItemDetails={makeMediaItemDetails({
					purchaseStatus: PurchaseStatus.NOT_PURCHASED,
				})}
			/>,
		);

		openMenu(screen.getByTestId("purchase-status-trigger"));
		fireEvent.click(screen.getByText("purchaseStatus.purchased"));

		await vi.waitFor(() =>
			expect(toast).toHaveBeenCalledWith(
				"mediaItemDetails.purchaseStatusUpdateFailed",
				{ variant: "destructive" },
			),
		);
		expect(invalidate).not.toHaveBeenCalled();
	});
});
