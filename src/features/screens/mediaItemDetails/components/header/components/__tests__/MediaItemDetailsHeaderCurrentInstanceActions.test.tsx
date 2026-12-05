import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MediaItemDetailsHeaderCurrentInstanceActions } from "#/features/screens/mediaItemDetails/components/header/components/MediaItemDetailsHeaderCurrentInstanceActions";

vi.mock("react-i18next", () => ({
	useTranslation: () => ({ t: (key: string) => key }),
}));

const baseProps = {
	isInProgress: true,
	isOnHold: false,
	isUpdatingStatus: false,
	onReviewAndComplete: vi.fn(),
	onPutOnHold: vi.fn(),
	onResume: vi.fn(),
	onRequestDrop: vi.fn(),
};

afterEach(cleanup);

describe("MediaItemDetailsHeaderCurrentInstanceActions", () => {
	it("shows Review & Complete, On Hold, and Drop while in progress", () => {
		render(<MediaItemDetailsHeaderCurrentInstanceActions {...baseProps} />);

		expect(
			screen.getByText("mediaItemDetails.reviewAndComplete"),
		).toBeInTheDocument();
		expect(screen.getByText("status.on_hold")).toBeInTheDocument();
		expect(
			screen.getByText("mediaItemDetails.markAsDropped"),
		).toBeInTheDocument();
	});

	it("calls onPutOnHold when On Hold is clicked while in progress", () => {
		const onPutOnHold = vi.fn();
		render(
			<MediaItemDetailsHeaderCurrentInstanceActions
				{...baseProps}
				onPutOnHold={onPutOnHold}
			/>,
		);

		fireEvent.click(screen.getByText("status.on_hold"));

		expect(onPutOnHold).toHaveBeenCalledTimes(1);
	});

	it("shows only Resume, with no Drop action, when not in progress and not on hold", () => {
		render(
			<MediaItemDetailsHeaderCurrentInstanceActions
				{...baseProps}
				isInProgress={false}
				isOnHold={false}
			/>,
		);

		expect(screen.getByText("mediaItemDetails.resume")).toBeInTheDocument();
		expect(
			screen.queryByText("mediaItemDetails.markAsDropped"),
		).not.toBeInTheDocument();
	});

	it("shows Resume and Drop while on hold", () => {
		render(
			<MediaItemDetailsHeaderCurrentInstanceActions
				{...baseProps}
				isInProgress={false}
				isOnHold
			/>,
		);

		expect(screen.getByText("mediaItemDetails.resume")).toBeInTheDocument();
		expect(
			screen.getByText("mediaItemDetails.markAsDropped"),
		).toBeInTheDocument();
	});

	it("calls onResume when Resume is clicked", () => {
		const onResume = vi.fn();
		render(
			<MediaItemDetailsHeaderCurrentInstanceActions
				{...baseProps}
				isInProgress={false}
				onResume={onResume}
			/>,
		);

		fireEvent.click(screen.getByText("mediaItemDetails.resume"));

		expect(onResume).toHaveBeenCalledTimes(1);
	});

	it("calls onRequestDrop when Drop is clicked", () => {
		const onRequestDrop = vi.fn();
		render(
			<MediaItemDetailsHeaderCurrentInstanceActions
				{...baseProps}
				onRequestDrop={onRequestDrop}
			/>,
		);

		fireEvent.click(screen.getByText("mediaItemDetails.markAsDropped"));

		expect(onRequestDrop).toHaveBeenCalledTimes(1);
	});

	it("disables every button while updating status", () => {
		render(
			<MediaItemDetailsHeaderCurrentInstanceActions
				{...baseProps}
				isUpdatingStatus
			/>,
		);

		expect(
			screen.getByText("mediaItemDetails.reviewAndComplete").closest("button"),
		).toBeDisabled();
		expect(screen.getByText("status.on_hold").closest("button")).toBeDisabled();
		expect(
			screen.getByText("mediaItemDetails.markAsDropped").closest("button"),
		).toBeDisabled();
	});
});
