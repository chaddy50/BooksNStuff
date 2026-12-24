import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { MetadataList } from "#/features/screens/mediaItemDetails/components/metadata/components/MetadataList";
import { MediaItemType } from "#/lib/enums";

vi.mock("react-i18next", () => ({
	useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock("@tanstack/react-router", () => ({
	Link: ({
		to,
		params,
		children,
	}: {
		to: string;
		params: Record<string, string>;
		children: React.ReactNode;
	}) => (
		<a href={to.replace(/\$(\w+)/g, (_, name) => params[name])}>{children}</a>
	),
}));

const baseProps = {
	releaseDate: null,
	genreId: null,
	genreName: null,
	tags: [],
};

afterEach(cleanup);

// Creator and series live in the media item header instead — this list covers
// release year, genre, type-specific fields, and tags.
describe("MetadataList", () => {
	it("shows each tag", () => {
		render(
			<MetadataList
				{...baseProps}
				type={MediaItemType.BOOK}
				metadata={null}
				tags={["favorite", "cozy"]}
			/>,
		);

		expect(screen.getByText("favorite")).toBeInTheDocument();
		expect(screen.getByText("cozy")).toBeInTheDocument();
	});

	it("shows type-specific details like page count", () => {
		render(
			<MetadataList
				{...baseProps}
				type={MediaItemType.BOOK}
				metadata={{ pageCount: 400 }}
			/>,
		);

		expect(screen.getByText("400")).toBeInTheDocument();
	});

	it("shows a movie's runtime", () => {
		render(
			<MetadataList
				{...baseProps}
				type={MediaItemType.MOVIE}
				metadata={{ runtime: 120 }}
			/>,
		);

		expect(screen.getByText("2 time.hours")).toBeInTheDocument();
	});

	it("shows a tv show's season count", () => {
		render(
			<MetadataList
				{...baseProps}
				type={MediaItemType.TV_SHOW}
				metadata={{ seasons: 3 }}
			/>,
		);

		expect(screen.getByText("3")).toBeInTheDocument();
	});

	it("shows a video game's platforms", () => {
		render(
			<MetadataList
				{...baseProps}
				type={MediaItemType.VIDEO_GAME}
				metadata={{ platforms: ["PC", "PS5"] }}
			/>,
		);

		expect(screen.getByText("PC, PS5")).toBeInTheDocument();
	});

	it("shows a podcast's episode count", () => {
		render(
			<MetadataList
				{...baseProps}
				type={MediaItemType.PODCAST}
				metadata={{ episodeTitles: ["Ep 1", "Ep 2"] }}
			/>,
		);

		expect(screen.getByText("2 podcast.episodesCount")).toBeInTheDocument();
	});

	it("shows the release year", () => {
		render(
			<MetadataList
				{...baseProps}
				type={MediaItemType.BOOK}
				metadata={null}
				releaseDate="2019-01-01"
			/>,
		);

		expect(screen.getByText("2019")).toBeInTheDocument();
	});

	it("shows the genre as a link to the genre page", () => {
		render(
			<MetadataList
				{...baseProps}
				type={MediaItemType.BOOK}
				metadata={null}
				genreId={3}
				genreName="Sci-Fi"
			/>,
		);

		expect(screen.getByRole("link", { name: "Sci-Fi" })).toHaveAttribute(
			"href",
			"/genre/3",
		);
	});

	it("renders the tags row after the genre row", () => {
		render(
			<MetadataList
				{...baseProps}
				type={MediaItemType.BOOK}
				metadata={null}
				genreId={3}
				genreName="Sci-Fi"
				tags={["favorite"]}
			/>,
		);

		const genreRow = screen.getByText("Sci-Fi");
		const tagsRow = screen.getByTestId("media-item-details-metadata-tags");

		expect(
			genreRow.compareDocumentPosition(tagsRow) &
				Node.DOCUMENT_POSITION_FOLLOWING,
		).toBeTruthy();
	});

	it("returns nothing when there is no content left to show", () => {
		const { container } = render(
			<MetadataList {...baseProps} type={MediaItemType.BOOK} metadata={null} />,
		);

		expect(container).toBeEmptyDOMElement();
	});
});
