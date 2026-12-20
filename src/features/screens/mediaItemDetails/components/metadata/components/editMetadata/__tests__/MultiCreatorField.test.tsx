import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
	MultiCreatorField,
	type MultiCreatorFieldValue,
} from "../MultiCreatorField";

vi.mock("#/features/screens/creatorDetails/creatorDetails", () => ({
	getCreatorListForUser: vi.fn().mockResolvedValue([
		{ id: 1, name: "John Fletcher" },
		{ id: 2, name: "William Shakespeare" },
		{ id: 3, name: "Brandon Sanderson" },
	]),
}));

afterEach(cleanup);

function renderField(initialValue: MultiCreatorFieldValue = []) {
	const onChange = vi.fn();
	render(
		<MultiCreatorField
			label="Author"
			initialValue={initialValue}
			onChange={onChange}
		/>,
	);
	return { onChange };
}

function openDropdown() {
	fireEvent.click(screen.getByRole("button", { name: /./ }));
}

describe("MultiCreatorField", () => {
	it("shows the fallback label on the trigger when nothing is selected", () => {
		renderField([]);

		expect(screen.getByRole("button")).toHaveTextContent("Author");
	});

	it("shows every selected creator's name, joined, on the trigger", () => {
		renderField([
			{ mode: "existing", creatorId: 1, name: "John Fletcher" },
			{ mode: "existing", creatorId: 2, name: "William Shakespeare" },
		]);

		expect(screen.getByRole("button")).toHaveTextContent(
			"John Fletcher, William Shakespeare",
		);
	});

	it("marks every selected creator as checked in the open dropdown", async () => {
		renderField([{ mode: "existing", creatorId: 1, name: "John Fletcher" }]);
		openDropdown();

		const fletcherOption = await screen.findByRole("option", {
			name: "John Fletcher",
		});
		const shakespeareOption = screen.getByRole("option", {
			name: "William Shakespeare",
		});
		expect(fletcherOption).toHaveAttribute("aria-selected", "true");
		expect(shakespeareOption).toHaveAttribute("aria-selected", "false");
	});

	it("adds a known creator from the dropdown without deselecting the others", async () => {
		const { onChange } = renderField([
			{ mode: "existing", creatorId: 1, name: "John Fletcher" },
		]);
		openDropdown();

		fireEvent.click(
			await screen.findByRole("option", { name: "William Shakespeare" }),
		);

		expect(onChange).toHaveBeenLastCalledWith([
			{ mode: "existing", creatorId: 1, name: "John Fletcher" },
			{ mode: "existing", creatorId: 2, name: "William Shakespeare" },
		]);
	});

	it("removes a creator by toggling its already-checked option again", async () => {
		const { onChange } = renderField([
			{ mode: "existing", creatorId: 1, name: "John Fletcher" },
			{ mode: "existing", creatorId: 2, name: "William Shakespeare" },
		]);
		openDropdown();

		fireEvent.click(
			await screen.findByRole("option", { name: "John Fletcher" }),
		);

		expect(onChange).toHaveBeenLastCalledWith([
			{ mode: "existing", creatorId: 2, name: "William Shakespeare" },
		]);
	});

	it("adds a brand-new creator entry via the create-new row, appended to the existing selection", async () => {
		const { onChange } = renderField([
			{ mode: "existing", creatorId: 1, name: "John Fletcher" },
		]);
		openDropdown();

		const input = screen.getByPlaceholderText("Search...");
		fireEvent.change(input, { target: { value: "Someone New" } });
		fireEvent.click(await screen.findByText(/Someone New/));

		expect(onChange).toHaveBeenLastCalledWith([
			{ mode: "existing", creatorId: 1, name: "John Fletcher" },
			{ mode: "new", name: "Someone New" },
		]);
	});

	it("shows a pending new creator as a checked row in the dropdown", async () => {
		renderField([{ mode: "new", name: "Someone New" }]);
		openDropdown();

		expect(
			await screen.findByRole("option", {
				name: "Someone New",
				selected: true,
			}),
		).toBeInTheDocument();
	});

	it("floats a selected existing creator above unselected ones, below any pending new entry", async () => {
		renderField([
			{ mode: "new", name: "Someone New" },
			{ mode: "existing", creatorId: 3, name: "Brandon Sanderson" },
		]);
		openDropdown();
		await screen.findByRole("option", { name: "William Shakespeare" });

		const optionNames = screen
			.getAllByRole("option")
			.map((option) => option.textContent);

		expect(optionNames).toEqual([
			"Someone New",
			"Brandon Sanderson",
			"John Fletcher",
			"William Shakespeare",
		]);
	});

	it("removes a pending new creator by toggling its row again", async () => {
		const { onChange } = renderField([
			{ mode: "existing", creatorId: 1, name: "John Fletcher" },
			{ mode: "new", name: "Someone New" },
		]);
		openDropdown();

		fireEvent.click(await screen.findByRole("option", { name: "Someone New" }));

		expect(onChange).toHaveBeenLastCalledWith([
			{ mode: "existing", creatorId: 1, name: "John Fletcher" },
		]);
	});
});
