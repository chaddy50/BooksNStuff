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
			screen.getByText("searchAndAdd.noMatchesTitle:"),
		).toBeInTheDocument();
		expect(
			screen.getByText("searchAndAdd.noMatchesFor:thousand splendid"),
		).toBeInTheDocument();
	});

	// Matches the add section's plain "No results" text treatment instead of a
	// distinct gray box, which otherwise reads as a separate surface butting
	// up against the filter row right above it.
	it("renders as plain muted text, with no boxed/gray background", () => {
		const { container } = render(<NoMatchesNote query="thousand splendid" />);
		expect(container.firstElementChild).not.toHaveClass("bg-accent");
		expect(container.firstElementChild).toHaveClass(
			"text-muted-foreground",
			"text-center",
			"py-6",
		);
	});
});
