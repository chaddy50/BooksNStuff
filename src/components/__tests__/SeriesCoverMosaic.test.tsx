import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { SeriesCoverMosaic } from "#/components/SeriesCoverMosaic";

afterEach(cleanup);

describe("SeriesCoverMosaic", () => {
	it("renders a placeholder tile and no image when given no covers", () => {
		const { container } = render(<SeriesCoverMosaic coverImageUrls={[]} />);

		expect(container.querySelectorAll("img")).toHaveLength(0);
		expect(container.querySelectorAll(".bg-muted")).toHaveLength(1);
	});

	it("renders exactly one image when given one cover", () => {
		const { container } = render(
			<SeriesCoverMosaic coverImageUrls={["/cover.jpg"]} />,
		);

		expect(container.querySelectorAll("img")).toHaveLength(1);
	});

	it("stretches covers to fill their tile instead of cropping them, matching MediaItemCard", () => {
		const { container } = render(
			<SeriesCoverMosaic coverImageUrls={["/cover.jpg"]} />,
		);

		expect(container.querySelector("img")).toHaveClass("object-fill");
	});

	it("places two covers diagonally — first top-left, second bottom-right — with blank tiles between", () => {
		const { container } = render(
			<SeriesCoverMosaic coverImageUrls={["/a.jpg", "/b.jpg"]} />,
		);

		const wrapper = container.firstElementChild as HTMLElement;
		expect(wrapper).toHaveClass("grid-cols-2", "grid-rows-2");
		const tiles = wrapper.children;
		expect(tiles).toHaveLength(4);
		expect(tiles[0]).toHaveAttribute("src", "/a.jpg");
		expect(tiles[1]).toHaveClass("bg-muted");
		expect(tiles[2]).toHaveClass("bg-muted");
		expect(tiles[3]).toHaveAttribute("src", "/b.jpg");
	});

	it("centers the first cover in the top row at a normal tile's width instead of stretching it", () => {
		const { container } = render(
			<SeriesCoverMosaic coverImageUrls={["/a.jpg", "/b.jpg", "/c.jpg"]} />,
		);

		const wrapper = container.firstElementChild as HTMLElement;
		expect(wrapper).toHaveClass("grid-cols-2", "grid-rows-2");
		const tiles = wrapper.children;
		expect(tiles).toHaveLength(3);

		const topRowWrapper = tiles[0] as HTMLElement;
		expect(topRowWrapper).toHaveClass("col-span-2", "justify-center");
		// Same muted-gray as the blank tiles elsewhere (2-cover layout,
		// podcast letterboxing) — not the grid's own darker background.
		expect(topRowWrapper).toHaveClass("bg-muted");
		const topImage = topRowWrapper.querySelector("img");
		expect(topImage).toHaveAttribute("src", "/a.jpg");
		expect(topImage).toHaveClass("w-1/2");
		expect(topImage).not.toHaveClass("w-full");

		expect(tiles[1]).toHaveAttribute("src", "/b.jpg");
		expect(tiles[2]).toHaveAttribute("src", "/c.jpg");
	});

	it("renders four tiles in a 2x2 layout when given four covers", () => {
		const { container } = render(
			<SeriesCoverMosaic
				coverImageUrls={["/a.jpg", "/b.jpg", "/c.jpg", "/d.jpg"]}
			/>,
		);

		const wrapper = container.firstElementChild;
		expect(container.querySelectorAll("img")).toHaveLength(4);
		expect(wrapper).toHaveClass("grid-cols-2", "grid-rows-2");
	});

	it("renders a placeholder tile at a null slot within a 4-cover mosaic instead of skipping it", () => {
		const { container } = render(
			<SeriesCoverMosaic
				coverImageUrls={["/a.jpg", null, "/c.jpg", "/d.jpg"]}
			/>,
		);

		expect(container.querySelectorAll("img")).toHaveLength(3);
		expect(container.querySelectorAll(".bg-muted")).toHaveLength(1);
	});

	it("still shows a later item's cover in its bottom-right slot even when an earlier item has none", () => {
		const { container } = render(
			<SeriesCoverMosaic coverImageUrls={[null, "/b.jpg"]} />,
		);

		const wrapper = container.firstElementChild as HTMLElement;
		const tiles = wrapper.children;
		expect(tiles).toHaveLength(4);
		expect(tiles[0]).toHaveClass("bg-muted");
		expect(tiles[3]).toHaveAttribute("src", "/b.jpg");
		expect(container.querySelectorAll(".bg-muted")).toHaveLength(3);
	});

	it("contains podcast covers instead of stretching them, matching MediaItemCard", () => {
		const { container } = render(
			<SeriesCoverMosaic coverImageUrls={["/cover.jpg"]} isPodcast />,
		);

		expect(container.querySelector("img")).toHaveClass("object-contain");
		expect(container.querySelector("img")).not.toHaveClass("object-fill");
	});

	it("collapses to a single image when both covers are identical", () => {
		const { container } = render(
			<SeriesCoverMosaic coverImageUrls={["/show.jpg", "/show.jpg"]} />,
		);

		const images = container.querySelectorAll("img");
		expect(images).toHaveLength(1);
		expect(images[0]).toHaveAttribute("src", "/show.jpg");
	});

	it("collapses to a single image when all four covers are identical", () => {
		const { container } = render(
			<SeriesCoverMosaic
				coverImageUrls={["/show.jpg", "/show.jpg", "/show.jpg", "/show.jpg"]}
			/>,
		);

		const images = container.querySelectorAll("img");
		expect(images).toHaveLength(1);
		expect(images[0]).toHaveAttribute("src", "/show.jpg");
	});
});
