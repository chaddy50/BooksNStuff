import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StatusFields } from "#/features/screens/mediaItemDetails/components/metadata/components/editMetadata/StatusFields";
import type { MediaItemDetails } from "#/features/screens/mediaItemDetails/mediaItemDetails";
import { MediaItemStatus, PurchaseStatus } from "#/lib/enums";

vi.mock("react-i18next", () => ({
	useTranslation: () => ({ t: (key: string) => key }),
}));

const invalidate = vi.fn();
vi.mock("@tanstack/react-router", () => ({
	useRouter: () => ({ invalidate }),
}));

vi.mock("#/features/screens/mediaItemDetails/mediaItemDetails", () => ({
	updateMediaItemStatus: vi.fn().mockResolvedValue(null),
	setPurchaseStatus: vi.fn().mockResolvedValue(undefined), // skipcq: JS-W1042 (required by mockResolvedValue's arity)
	setMediaItemExpectedReleaseDate: vi.fn().mockResolvedValue(undefined), // skipcq: JS-W1042 (required by mockResolvedValue's arity)
}));

vi.mock("#/components/hooks/useToast", () => ({
	useToast: () => ({ toast: vi.fn() }),
}));

function makeMediaItemDetails(
	overrides: Partial<MediaItemDetails> = {},
): MediaItemDetails {
	return {
		id: 1,
		status: MediaItemStatus.IN_PROGRESS,
		purchaseStatus: PurchaseStatus.NOT_PURCHASED,
		expectedReleaseDate: null,
		...overrides,
	} as unknown as MediaItemDetails;
}

afterEach(cleanup);
beforeEach(() => vi.clearAllMocks());

describe("StatusFields", () => {
	it("shows the expected-release-date field alongside status and purchase status when Waiting for Next Release", () => {
		render(
			<StatusFields
				mediaItemDetails={makeMediaItemDetails({
					status: MediaItemStatus.WAITING_FOR_NEXT_RELEASE,
				})}
				onSeriesCompletionNeeded={vi.fn()}
			/>,
		);

		expect(screen.getByText("metadata.status")).toBeInTheDocument();
		expect(screen.getByText("metadata.purchaseStatus")).toBeInTheDocument();
		expect(
			screen.getByText("mediaItemDetails.expectedReleaseDate"),
		).toBeInTheDocument();
	});

	it("groups status with the expected-release-date field on one row, putting purchase status on its own row", () => {
		render(
			<StatusFields
				mediaItemDetails={makeMediaItemDetails({
					status: MediaItemStatus.WAITING_FOR_NEXT_RELEASE,
				})}
				onSeriesCompletionNeeded={vi.fn()}
			/>,
		);

		const statusRow =
			screen.getByText("metadata.status").parentElement?.parentElement;
		const dateRow = screen.getByText("mediaItemDetails.expectedReleaseDate")
			.parentElement?.parentElement;
		const purchaseStatusRow = screen.getByText("metadata.purchaseStatus")
			.parentElement?.parentElement;

		expect(statusRow).toBe(dateRow);
		expect(purchaseStatusRow).not.toBe(statusRow);
	});

	it("does not show the expected-release-date field for a status other than Waiting for Next Release", () => {
		render(
			<StatusFields
				mediaItemDetails={makeMediaItemDetails({
					status: MediaItemStatus.IN_PROGRESS,
				})}
				onSeriesCompletionNeeded={vi.fn()}
			/>,
		);

		expect(
			screen.queryByText("mediaItemDetails.expectedReleaseDate"),
		).not.toBeInTheDocument();
	});
});
