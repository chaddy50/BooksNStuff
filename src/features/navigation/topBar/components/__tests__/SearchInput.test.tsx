import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TooltipProvider } from "#/components/ui/tooltip";
import { SearchInput } from "#/features/navigation/topBar/components/SearchInput";

vi.mock("react-i18next", () => ({
	useTranslation: () => ({ t: (key: string) => key }),
}));

const open = vi.fn();
vi.mock("#/features/quickSwitcher/useQuickSwitcher", () => ({
	useQuickSwitcher: () => ({ open }),
}));

afterEach(cleanup);
afterEach(() => open.mockClear());

function renderSearchInput() {
	return render(
		<TooltipProvider>
			<SearchInput />
		</TooltipProvider>,
	);
}

describe("SearchInput", () => {
	it("stretches to fill its row below md, reverting to a fixed width at md and up", () => {
		renderSearchInput();
		expect(screen.getByPlaceholderText("Search...")).toHaveClass(
			"w-full",
			"md:w-48",
		);
	});

	it("matches the filter button's 44px tap-target height below md", () => {
		renderSearchInput();
		expect(screen.getByPlaceholderText("Search...")).toHaveClass("max-md:h-11");
	});

	it("opens the quick switcher when clicked", () => {
		renderSearchInput();
		fireEvent.click(screen.getByPlaceholderText("Search..."));
		expect(open).toHaveBeenCalledOnce();
	});

	it("opens the quick switcher when focused", () => {
		renderSearchInput();
		fireEvent.focus(screen.getByPlaceholderText("Search..."));
		expect(open).toHaveBeenCalledOnce();
	});

	it("is read-only so it never accepts typed in-place filtering", () => {
		renderSearchInput();
		expect(screen.getByPlaceholderText("Search...")).toHaveAttribute(
			"readOnly",
		);
	});
});
