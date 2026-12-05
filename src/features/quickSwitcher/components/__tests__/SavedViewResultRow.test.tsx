import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { ViewQuickSwitcherResult } from "../../types";
import { SavedViewResultRow } from "../SavedViewResultRow";

afterEach(cleanup);

const result: ViewQuickSwitcherResult = {
	kind: "view",
	id: 1,
	name: "Want to Buy",
};

describe("SavedViewResultRow", () => {
	it("renders the view name", () => {
		render(<SavedViewResultRow result={result} isHero={false} />);
		expect(screen.getByText("Want to Buy")).toBeInTheDocument();
	});

	it("renders larger when isHero is true", () => {
		render(<SavedViewResultRow result={result} isHero={true} />);
		expect(screen.getByText("Want to Buy")).toHaveClass("text-base");
	});

	it("renders smaller when isHero is false", () => {
		render(<SavedViewResultRow result={result} isHero={false} />);
		expect(screen.getByText("Want to Buy")).toHaveClass("text-sm");
	});
});
