import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SearchAndAddProvider, useSearchAndAdd } from "../useSearchAndAdd";

vi.mock("../SearchAndAdd", () => ({
	SearchAndAdd: ({ isOpen }: { isOpen: boolean }) => (
		<div data-testid="quick-switcher-state">{String(isOpen)}</div>
	),
}));

function OpenButton() {
	const { open } = useSearchAndAdd();
	return (
		<button type="button" onClick={open}>
			open
		</button>
	);
}

function ReadSearchAndAddOutsideProvider() {
	useSearchAndAdd();
	return null;
}

afterEach(cleanup);

describe("useSearchAndAdd", () => {
	it("throws when used outside a SearchAndAddProvider", () => {
		expect(() => render(<ReadSearchAndAddOutsideProvider />)).toThrow(
			/SearchAndAddProvider/,
		);
	});

	it("starts closed and opens when a consumer calls open()", () => {
		render(
			<SearchAndAddProvider>
				<OpenButton />
			</SearchAndAddProvider>,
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
			<SearchAndAddProvider>
				<div>content</div>
			</SearchAndAddProvider>,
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
