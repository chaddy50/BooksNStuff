import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { CreatorQuickSwitcherResult } from "../../types";
import { CreatorResultRow } from "../CreatorResultRow";

vi.mock("react-i18next", () => ({
	useTranslation: () => ({ t: (key: string) => key }),
}));

afterEach(cleanup);

const result: CreatorQuickSwitcherResult = {
	kind: "creator",
	id: 1,
	name: "Denis Villeneuve",
	role: "director",
	itemCount: 2,
};

describe("CreatorResultRow", () => {
	it("renders the name and role folded in with the item count", () => {
		render(<CreatorResultRow result={result} isHero={false} />);
		expect(screen.getByText("Denis Villeneuve")).toBeInTheDocument();
		expect(screen.getByText("metadata.director · 2 items")).toBeInTheDocument();
	});

	it("omits the role segment when role is null", () => {
		render(
			<CreatorResultRow result={{ ...result, role: null }} isHero={false} />,
		);
		expect(screen.getByText("2 items")).toBeInTheDocument();
	});

	it("renders larger when isHero is true", () => {
		render(<CreatorResultRow result={result} isHero={true} />);
		expect(screen.getByText("Denis Villeneuve")).toHaveClass("text-base");
		expect(screen.getByText("DV")).toHaveClass("size-14");
	});

	it("renders smaller when isHero is false", () => {
		render(<CreatorResultRow result={result} isHero={false} />);
		expect(screen.getByText("Denis Villeneuve")).toHaveClass("text-sm");
		expect(screen.getByText("DV")).toHaveClass("size-7");
	});
});
