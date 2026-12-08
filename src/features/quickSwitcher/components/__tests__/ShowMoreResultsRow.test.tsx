import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ShowMoreResultsRow } from "../ShowMoreResultsRow";

vi.mock("react-i18next", () => ({
	useTranslation: () => ({
		t: (key: string) => key,
	}),
}));

afterEach(cleanup);

describe("ShowMoreResultsRow", () => {
	it("renders the show-more-results label", () => {
		render(<ShowMoreResultsRow />);
		expect(
			screen.getByText("quickSwitcher.showMoreResults"),
		).toBeInTheDocument();
	});
});
