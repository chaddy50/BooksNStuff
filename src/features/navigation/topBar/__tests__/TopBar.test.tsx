import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TopBar } from "#/features/navigation/topBar/TopBar";

vi.mock("react-i18next", () => ({
	useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock("@tanstack/react-router", () => ({
	useNavigate: () => vi.fn(),
	useRouter: () => ({ history: { back: vi.fn() } }),
}));

vi.mock("#/features/navigation/topBar/components/SearchInput", () => ({
	SearchInput: () => <input data-testid="search-input" type="text" />,
}));

let hiddenHeight = 0;

vi.mock("#/components/hooks/useHeaderScrollOffset", () => ({
	useHeaderScrollOffset: () => hiddenHeight,
}));

const originalOffsetHeight = Object.getOwnPropertyDescriptor(
	HTMLElement.prototype,
	"offsetHeight",
);

afterEach(() => {
	hiddenHeight = 0;
	if (originalOffsetHeight) {
		Object.defineProperty(
			HTMLElement.prototype,
			"offsetHeight",
			originalOffsetHeight,
		);
	}
	cleanup();
});

describe("TopBar", () => {
	it("lets the right slot wrap onto the header's existing flex row instead of forcing its own full-width row", () => {
		render(
			<TopBar title="Library" right={<div data-testid="right-content" />} />,
		);

		const rightRow = screen.getByTestId("right-content").parentElement;
		expect(rightRow).not.toHaveClass("w-full");
	});

	it("keeps the search trigger visually after the right slot at md and up", () => {
		render(
			<TopBar title="Library" right={<div data-testid="right-content" />} />,
		);

		const searchInputWrapper = screen.getByTestId("search-input").parentElement;
		expect(searchInputWrapper).toHaveClass("md:order-last");
	});

	it("still renders without a right slot", () => {
		render(<TopBar title="Library" />);

		expect(screen.getByText("Library")).toBeInTheDocument();
	});

	it("keeps the header fully in place when nothing has been scrolled", () => {
		hiddenHeight = 0;
		render(<TopBar title="Library" />);

		const header = screen.getByTestId("top-bar-header");
		expect(header).toHaveStyle({ "--header-hidden-height": "0px" });
	});

	it("moves the header up by exactly the hidden amount reported by the scroll hook", () => {
		hiddenHeight = 37;
		render(<TopBar title="Library" />);

		const header = screen.getByTestId("top-bar-header");
		expect(header).toHaveStyle({ "--header-hidden-height": "-37px" });
	});

	it("keeps the header pinned at md and up regardless of the mobile hidden amount", () => {
		hiddenHeight = 37;
		render(<TopBar title="Library" />);

		const header = screen.getByTestId("top-bar-header");
		expect(header).toHaveClass("md:sticky", "md:translate-y-0");
	});

	it("reserves the header's full rendered height as a mobile-only spacer, constant regardless of scroll", () => {
		Object.defineProperty(HTMLElement.prototype, "offsetHeight", {
			configurable: true,
			value: 112,
		});

		hiddenHeight = 0;
		const { rerender } = render(<TopBar title="Library" />);
		const spacer = screen.getByTestId("top-bar-spacer");
		expect(spacer).toHaveClass("md:hidden");
		expect(spacer).toHaveStyle({ height: "112px" });

		hiddenHeight = 80;
		rerender(<TopBar title="Library" />);
		expect(spacer).toHaveStyle({ height: "112px" });
	});
});
