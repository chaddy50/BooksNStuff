import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PurchasedBadge } from "#/components/PurchasedBadge";
import { TooltipProvider } from "#/components/ui/tooltip";
import { PurchaseStatus } from "#/lib/enums";

vi.mock("react-i18next", () => ({
	useTranslation: () => ({ t: (key: string) => key }),
}));

afterEach(cleanup);

describe("PurchasedBadge", () => {
	it("gives the Free status the same badge color as Purchased", () => {
		const { container: freeContainer } = render(
			<TooltipProvider>
				<PurchasedBadge purchaseStatus={PurchaseStatus.FREE} />
			</TooltipProvider>,
		);
		const { container: purchasedContainer } = render(
			<TooltipProvider>
				<PurchasedBadge purchaseStatus={PurchaseStatus.PURCHASED} />
			</TooltipProvider>,
		);

		const freeClassName = freeContainer.querySelector(
			'[data-testid="purchased-badge"]',
		)?.className;
		const purchasedClassName = purchasedContainer.querySelector(
			'[data-testid="purchased-badge"]',
		)?.className;

		expect(freeClassName).toMatch(/\bbg-green-700\b/);
		expect(freeClassName).toBe(purchasedClassName);
	});
});
