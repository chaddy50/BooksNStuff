import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Artwork } from "#/features/screens/mediaItemDetails/components/metadata/components/Artwork";
import type { MediaItemDetails } from "#/features/screens/mediaItemDetails/mediaItemDetails";
import { MediaItemType } from "#/lib/enums";

const baseMediaItemDetails = {
	title: "Neuromancer",
	type: MediaItemType.BOOK,
	coverImageUrl: null,
} as unknown as MediaItemDetails;

afterEach(cleanup);

describe("Artwork", () => {
	it("shows the item's title instead of a generic placeholder when there is no cover", () => {
		render(<Artwork mediaItemDetails={baseMediaItemDetails} />);

		expect(screen.getByText("Neuromancer")).toBeInTheDocument();
		expect(screen.queryByText("No Cover")).not.toBeInTheDocument();
	});

	it("still renders the cover image when one is set, not the title fallback", () => {
		render(
			<Artwork
				mediaItemDetails={
					{
						...baseMediaItemDetails,
						coverImageUrl: "https://example.com/neuromancer.jpg",
					} as unknown as MediaItemDetails
				}
			/>,
		);

		expect(screen.getByAltText("Neuromancer")).toHaveAttribute(
			"src",
			"https://example.com/neuromancer.jpg",
		);
		expect(screen.queryByText("Neuromancer")).toBeNull();
	});
});
