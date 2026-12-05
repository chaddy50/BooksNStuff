import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SearchAndAddRow } from "../SearchAndAddRow";

vi.mock("react-i18next", () => ({
	useTranslation: () => ({
		t: (key: string, options?: { query?: string }) =>
			`${key}:${options?.query ?? ""}`,
	}),
}));

afterEach(cleanup);

describe("SearchAndAddRow", () => {
	it("renders the query inside the label", () => {
		render(<SearchAndAddRow query="severance" />);
		expect(
			screen.getByText("quickSwitcher.searchAndAdd:severance"),
		).toBeInTheDocument();
	});
});
