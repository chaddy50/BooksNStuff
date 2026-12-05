import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { NoMatchesNote } from "../NoMatchesNote";

vi.mock("react-i18next", () => ({
	useTranslation: () => ({
		t: (key: string, options?: { query?: string }) =>
			`${key}:${options?.query ?? ""}`,
	}),
}));

afterEach(cleanup);

describe("NoMatchesNote", () => {
	it("renders the no-matches title and the query it found nothing for", () => {
		render(<NoMatchesNote query="thousand splendid" />);
		expect(
			screen.getByText("quickSwitcher.noMatchesTitle:"),
		).toBeInTheDocument();
		expect(
			screen.getByText("quickSwitcher.noMatchesFor:thousand splendid"),
		).toBeInTheDocument();
	});
});
