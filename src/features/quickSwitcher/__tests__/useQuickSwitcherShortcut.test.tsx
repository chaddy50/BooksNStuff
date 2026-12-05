import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { useQuickSwitcherShortcut } from "../useQuickSwitcherShortcut";

function ShortcutHarness({ toggle }: { toggle: () => void }) {
	useQuickSwitcherShortcut(toggle);
	return (
		<div>
			<input aria-label="unrelated input" />
			<button type="button">a button</button>
		</div>
	);
}

afterEach(cleanup);

describe("useQuickSwitcherShortcut", () => {
	it("calls toggle on Ctrl+Space regardless of focus", () => {
		const toggle = vi.fn();
		render(<ShortcutHarness toggle={toggle} />);

		fireEvent.keyDown(document.body, {
			key: " ",
			code: "Space",
			ctrlKey: true,
		});

		expect(toggle).toHaveBeenCalledOnce();
	});

	it("calls toggle on Ctrl+Space even while focus is inside a text input", () => {
		const toggle = vi.fn();
		const { getByLabelText } = render(<ShortcutHarness toggle={toggle} />);
		getByLabelText("unrelated input").focus();

		fireEvent.keyDown(document.activeElement ?? document.body, {
			key: " ",
			code: "Space",
			ctrlKey: true,
		});

		expect(toggle).toHaveBeenCalledOnce();
	});

	it("calls toggle on '/' when focus is outside a text field", () => {
		const toggle = vi.fn();
		const { getByText } = render(<ShortcutHarness toggle={toggle} />);
		getByText("a button").focus();

		fireEvent.keyDown(document.activeElement ?? document.body, { key: "/" });

		expect(toggle).toHaveBeenCalledOnce();
	});

	it("does not call toggle on '/' while focus is inside a text input", () => {
		const toggle = vi.fn();
		const { getByLabelText } = render(<ShortcutHarness toggle={toggle} />);
		getByLabelText("unrelated input").focus();

		fireEvent.keyDown(document.activeElement ?? document.body, { key: "/" });

		expect(toggle).not.toHaveBeenCalled();
	});
});
