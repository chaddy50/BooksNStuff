import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { MediaItemStatus, MediaItemType } from "#/lib/enums";
import type { TitleQuickSwitcherResult } from "../../types";
import { TitleResultRow } from "../TitleResultRow";

vi.mock("react-i18next", () => ({
	useTranslation: () => ({ t: (key: string) => key }),
}));

afterEach(cleanup);

const result: TitleQuickSwitcherResult = {
	kind: "title",
	id: 1,
	title: "Severance",
	type: MediaItemType.TV_SHOW,
	status: MediaItemStatus.IN_PROGRESS,
	coverImageUrl: "http://example.test/cover.jpg",
};

const resultWithoutCover: TitleQuickSwitcherResult = {
	...result,
	coverImageUrl: null,
};

describe("TitleResultRow", () => {
	it("renders the title and plain-text type/status meta", () => {
		render(<TitleResultRow result={result} isHero={false} />);
		expect(screen.getByText("Severance")).toBeInTheDocument();
		expect(
			screen.getByText("mediaType.tv_show · status.in_progress"),
		).toBeInTheDocument();
	});

	it("renders larger when isHero is true", () => {
		render(<TitleResultRow result={result} isHero={true} />);
		expect(screen.getByText("Severance")).toHaveClass("text-base");
	});

	it("renders smaller when isHero is false", () => {
		render(<TitleResultRow result={result} isHero={false} />);
		expect(screen.getByText("Severance")).toHaveClass("text-sm");
	});

	it("falls back to showing the title over missing cover art", () => {
		render(<TitleResultRow result={resultWithoutCover} isHero={false} />);
		expect(screen.getAllByText("Severance")).toHaveLength(2);
	});
});
