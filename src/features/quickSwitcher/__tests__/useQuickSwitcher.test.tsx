import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { QuickSwitcherProvider, useQuickSwitcher } from "../useQuickSwitcher";

vi.mock("../QuickSwitcher", () => ({
	QuickSwitcher: ({ isOpen }: { isOpen: boolean }) => (
		<div data-testid="quick-switcher-state">{String(isOpen)}</div>
	),
}));

function OpenButton() {
	const { open } = useQuickSwitcher();
	return (
		<button type="button" onClick={open}>
			open
		</button>
	);
}

function ReadQuickSwitcherOutsideProvider() {
	useQuickSwitcher();
	return null;
}

afterEach(cleanup);

describe("useQuickSwitcher", () => {
	it("throws when used outside a QuickSwitcherProvider", () => {
		expect(() => render(<ReadQuickSwitcherOutsideProvider />)).toThrow(
			/QuickSwitcherProvider/,
		);
	});

	it("starts closed and opens when a consumer calls open()", () => {
		render(
			<QuickSwitcherProvider>
				<OpenButton />
			</QuickSwitcherProvider>,
		);

		expect(screen.getByTestId("quick-switcher-state")).toHaveTextContent(
			"false",
		);

		fireEvent.click(screen.getByText("open"));

		expect(screen.getByTestId("quick-switcher-state")).toHaveTextContent(
			"true",
		);
	});

	it("toggles open via the Ctrl+Space shortcut", () => {
		render(
			<QuickSwitcherProvider>
				<div>content</div>
			</QuickSwitcherProvider>,
		);

		fireEvent.keyDown(document.body, {
			key: " ",
			code: "Space",
			ctrlKey: true,
		});
		expect(screen.getByTestId("quick-switcher-state")).toHaveTextContent(
			"true",
		);

		fireEvent.keyDown(document.body, {
			key: " ",
			code: "Space",
			ctrlKey: true,
		});
		expect(screen.getByTestId("quick-switcher-state")).toHaveTextContent(
			"false",
		);
	});
});
