import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { SeriesQuickSwitcherResult } from "../../types";
import { SeriesResultRow } from "../SeriesResultRow";

afterEach(cleanup);

const result: SeriesQuickSwitcherResult = {
	kind: "series",
	id: 1,
	name: "The History of Middle-Earth",
	itemCount: 9,
	finishedItemCount: 4,
	coverItems: [
		{ coverImageUrl: "http://example.test/1.jpg", title: "Book 1" },
		{ coverImageUrl: "http://example.test/2.jpg", title: "Book 2" },
	],
};

describe("SeriesResultRow", () => {
	it("renders the series name and finished-of-total progress text", () => {
		render(<SeriesResultRow result={result} isHero={false} />);
		expect(screen.getByText("The History of Middle-Earth")).toBeInTheDocument();
		expect(screen.getByText("4 of 9 finished")).toBeInTheDocument();
	});

	it("renders larger when isHero is true", () => {
		render(<SeriesResultRow result={result} isHero={true} />);
		expect(screen.getByText("The History of Middle-Earth")).toHaveClass(
			"text-base",
		);
	});

	it("renders smaller when isHero is false", () => {
		render(<SeriesResultRow result={result} isHero={false} />);
		expect(screen.getByText("The History of Middle-Earth")).toHaveClass(
			"text-sm",
		);
	});
});
