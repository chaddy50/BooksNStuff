import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DropMediaItemDialog } from "#/features/screens/mediaItemDetails/components/header/components/DropMediaItemDialog";

vi.mock("react-i18next", () => ({
	useTranslation: () => ({ t: (key: string) => key }),
}));

let isMobile = false;

vi.mock("#/components/hooks/useIsMobile", () => ({
	useIsMobile: () => isMobile,
}));

afterEach(() => {
	cleanup();
	isMobile = false;
});

describe("DropMediaItemDialog", () => {
	it("calls onConfirm with the typed reason when Drop is clicked", () => {
		const onConfirm = vi.fn();
		render(
			<DropMediaItemDialog
				open
				onClose={vi.fn()}
				onConfirm={onConfirm}
				isSubmitting={false}
			/>,
		);

		fireEvent.change(screen.getByRole("textbox"), {
			target: { value: "Lost interest" },
		});
		fireEvent.click(screen.getByText("mediaItemDetails.markAsDropped"));

		expect(onConfirm).toHaveBeenCalledWith("Lost interest");
	});

	it("calls onConfirm with an empty reason when confirmed with the field left blank", () => {
		const onConfirm = vi.fn();
		render(
			<DropMediaItemDialog
				open
				onClose={vi.fn()}
				onConfirm={onConfirm}
				isSubmitting={false}
			/>,
		);

		fireEvent.click(screen.getByText("mediaItemDetails.markAsDropped"));

		expect(onConfirm).toHaveBeenCalledWith("");
	});

	it("calls onClose without calling onConfirm when Cancel is clicked", () => {
		const onClose = vi.fn();
		const onConfirm = vi.fn();
		render(
			<DropMediaItemDialog
				open
				onClose={onClose}
				onConfirm={onConfirm}
				isSubmitting={false}
			/>,
		);

		fireEvent.click(screen.getByText("common.cancel"));

		expect(onClose).toHaveBeenCalled();
		expect(onConfirm).not.toHaveBeenCalled();
	});

	it("disables both buttons while submitting", () => {
		render(
			<DropMediaItemDialog
				open
				onClose={vi.fn()}
				onConfirm={vi.fn()}
				isSubmitting
			/>,
		);

		expect(screen.getByText("common.cancel").closest("button")).toBeDisabled();
		expect(
			screen.getByText("mediaItemDetails.markAsDropped").closest("button"),
		).toBeDisabled();
	});

	it("calls onClose from the header's Close button at a mobile viewport", () => {
		isMobile = true;
		const onClose = vi.fn();
		const onConfirm = vi.fn();

		render(
			<DropMediaItemDialog
				open
				onClose={onClose}
				onConfirm={onConfirm}
				isSubmitting={false}
			/>,
		);
		fireEvent.click(screen.getByRole("button", { name: "common.cancel" }));

		expect(onClose).toHaveBeenCalled();
		expect(onConfirm).not.toHaveBeenCalled();
	});

	it("calls onConfirm from the header's Save button at a mobile viewport", () => {
		isMobile = true;
		const onConfirm = vi.fn();

		render(
			<DropMediaItemDialog
				open
				onClose={vi.fn()}
				onConfirm={onConfirm}
				isSubmitting={false}
			/>,
		);
		fireEvent.click(
			screen.getByRole("button", { name: "mediaItemDetails.markAsDropped" }),
		);

		expect(onConfirm).toHaveBeenCalledWith("");
	});

	it("keeps the drop-reason description visible in the body at a mobile viewport", () => {
		isMobile = true;

		render(
			<DropMediaItemDialog
				open
				onClose={vi.fn()}
				onConfirm={vi.fn()}
				isSubmitting={false}
			/>,
		);

		expect(
			screen.getByText("mediaItemDetails.dropDialogDescription"),
		).toBeInTheDocument();
	});
});
