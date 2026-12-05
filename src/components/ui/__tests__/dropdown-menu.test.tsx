import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu";

afterEach(cleanup);

function renderMenu(onSelectFirst: () => void) {
	return render(
		<DropdownMenu>
			<DropdownMenuTrigger>Open menu</DropdownMenuTrigger>
			<DropdownMenuContent>
				<DropdownMenuItem onSelect={onSelectFirst}>First</DropdownMenuItem>
				<DropdownMenuItem>Second</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>,
	);
}

describe("DropdownMenu", () => {
	it("reveals its items after clicking the trigger", () => {
		renderMenu(vi.fn());

		expect(screen.queryByText("First")).not.toBeInTheDocument();

		fireEvent.pointerDown(screen.getByText("Open menu"), { button: 0 });

		expect(screen.getByText("First")).toBeInTheDocument();
		expect(screen.getByText("Second")).toBeInTheDocument();
	});

	it("fires the item's onSelect and closes the menu when an item is clicked", () => {
		const onSelectFirst = vi.fn();
		renderMenu(onSelectFirst);
		fireEvent.pointerDown(screen.getByText("Open menu"), { button: 0 });

		fireEvent.click(screen.getByText("First"));

		expect(onSelectFirst).toHaveBeenCalled();
		expect(screen.queryByText("First")).not.toBeInTheDocument();
	});
});
