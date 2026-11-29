import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { DetailsHeaderBackdrop } from "../DetailsHeaderBackdrop";

afterEach(cleanup);

describe("DetailsHeaderBackdrop", () => {
	it("renders its children", () => {
		render(
			<DetailsHeaderBackdrop>
				<p>content</p>
			</DetailsHeaderBackdrop>,
		);

		expect(screen.getByText("content")).toBeInTheDocument();
	});

	it("does not render a blurred cover-art image", () => {
		const { container } = render(
			<DetailsHeaderBackdrop>
				<p>content</p>
			</DetailsHeaderBackdrop>,
		);

		expect(container.querySelector("img")).not.toBeInTheDocument();
	});

	it("uses a plain theme-aware card background instead of a dark gradient overlay", () => {
		const { container } = render(
			<DetailsHeaderBackdrop>
				<p>content</p>
			</DetailsHeaderBackdrop>,
		);

		const root = container.firstChild as HTMLElement;
		expect(root).toHaveClass("bg-muted/60");
		expect(
			container.querySelector(".bg-gradient-to-b"),
		).not.toBeInTheDocument();
	});
});
