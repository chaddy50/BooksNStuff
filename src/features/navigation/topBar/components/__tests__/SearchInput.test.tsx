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
	it("collapses to a 44px icon-only tap target below md", () => {
		renderSearchInput();
		expect(screen.getByRole("button")).toHaveClass("max-md:size-11");
	});

	it("expands to a fixed-width labeled field at md and up", () => {
		renderSearchInput();
		expect(screen.getByRole("button")).toHaveClass("md:w-48");
	});

	it("hides the label text below md, showing only the icon", () => {
		renderSearchInput();
		expect(screen.getByText("Search...")).toHaveClass("hidden", "md:inline");
	});

	it("opens the quick switcher when clicked", () => {
		renderSearchInput();
		fireEvent.click(screen.getByRole("button"));
		expect(open).toHaveBeenCalledOnce();
	});
});
