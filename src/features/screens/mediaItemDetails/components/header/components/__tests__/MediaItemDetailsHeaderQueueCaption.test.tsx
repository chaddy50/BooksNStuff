import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { MediaItemDetailsHeaderQueueCaption } from "#/features/screens/mediaItemDetails/components/header/components/MediaItemDetailsHeaderQueueCaption";
import { MediaItemStatus } from "#/lib/enums";

afterEach(cleanup);

describe("MediaItemDetailsHeaderQueueCaption", () => {
	it("renders nothing when there are no caption labels", () => {
		const { container } = render(
			<MediaItemDetailsHeaderQueueCaption
				status={MediaItemStatus.IN_PROGRESS}
				rating={0}
				queueCaptionLabels={[]}
			/>,
		);

		expect(container).toBeEmptyDOMElement();
	});

	it("shows rating stars only when status is done", () => {
		render(
			<MediaItemDetailsHeaderQueueCaption
				status={MediaItemStatus.COMPLETED}
				rating={4}
				queueCaptionLabels={["Last read Jan 01, 2026"]}
			/>,
		);

		expect(screen.getByTestId("rating-stars")).toBeInTheDocument();
	});

	it("hides rating stars when status isn't done", () => {
		render(
			<MediaItemDetailsHeaderQueueCaption
				status={MediaItemStatus.ON_HOLD}
				rating={4}
				queueCaptionLabels={["On hold since Jan 01, 2026"]}
			/>,
		);

		expect(screen.queryByTestId("rating-stars")).not.toBeInTheDocument();
	});

	it("right-aligns the rating stars in their row", () => {
		render(
			<MediaItemDetailsHeaderQueueCaption
				status={MediaItemStatus.COMPLETED}
				rating={4}
				queueCaptionLabels={["Last read Jan 01, 2026"]}
			/>,
		);

		expect(screen.getByTestId("rating-stars").parentElement).toHaveClass(
			"justify-between",
		);
	});
});
