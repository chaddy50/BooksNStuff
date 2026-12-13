import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
	ResponsiveDialog,
	ResponsiveDialogBody,
	ResponsiveDialogDescription,
	ResponsiveDialogFooter,
	ResponsiveDialogHeader,
	ResponsiveDialogMobileDestructiveRow,
	ResponsiveDialogTitle,
} from "#/components/ui/responsive-dialog";

let isMobile = false;

vi.mock("#/components/hooks/useIsMobile", () => ({
	useIsMobile: () => isMobile,
}));

afterEach(() => {
	cleanup();
	isMobile = false;
});

describe("ResponsiveDialog", () => {
	it("renders dialog content, not sheet content, at a desktop viewport", () => {
		isMobile = false;

		render(
			<ResponsiveDialog open onOpenChange={() => undefined}>
				Content
			</ResponsiveDialog>,
		);

		expect(
			screen.getByText("Content").closest("[data-slot='dialog-content']"),
		).not.toBeNull();
		expect(document.querySelector("[data-slot='sheet-content']")).toBeNull();
	});

	it("renders sheet content, not dialog content, at a mobile viewport", () => {
		isMobile = true;

		render(
			<ResponsiveDialog open onOpenChange={() => undefined}>
				Content
			</ResponsiveDialog>,
		);

		expect(
			screen.getByText("Content").closest("[data-slot='sheet-content']"),
		).not.toBeNull();
		expect(document.querySelector("[data-slot='dialog-content']")).toBeNull();
	});

	it("never renders both a dialog and a sheet at once", () => {
		isMobile = true;

		render(
			<ResponsiveDialog open onOpenChange={() => undefined}>
				Content
			</ResponsiveDialog>,
		);

		expect(document.querySelectorAll("[role='dialog']").length).toBe(1);
	});

	it("gives the dialog an accessible description via ResponsiveDialogDescription", () => {
		render(
			<ResponsiveDialog open onOpenChange={() => undefined}>
				<ResponsiveDialogDescription>
					Extra detail for screen readers
				</ResponsiveDialogDescription>
			</ResponsiveDialog>,
		);

		expect(screen.getByText("Extra detail for screen readers")).toHaveAttribute(
			"data-slot",
			"dialog-description",
		);
		expect(screen.getByRole("dialog")).toHaveAccessibleDescription(
			"Extra detail for screen readers",
		);
	});

	it("pads the body to match the sheet's header inset at a mobile viewport", () => {
		isMobile = true;

		render(
			<ResponsiveDialog open onOpenChange={() => undefined}>
				<ResponsiveDialogBody>Body content</ResponsiveDialogBody>
			</ResponsiveDialog>,
		);

		expect(screen.getByText("Body content")).toHaveClass("px-6", "py-4");
	});

	it("lets the body claim the remaining height and scroll independently of the fixed header, at a mobile viewport", () => {
		isMobile = true;

		render(
			<ResponsiveDialog open onOpenChange={() => undefined}>
				<ResponsiveDialogBody>Body content</ResponsiveDialogBody>
			</ResponsiveDialog>,
		);

		expect(screen.getByText("Body content")).toHaveClass(
			"flex-1",
			"min-h-0",
			"overflow-y-auto",
		);
	});

	it("does not pad the body at a desktop viewport, since DialogContent already pads itself", () => {
		isMobile = false;

		render(
			<ResponsiveDialog open onOpenChange={() => undefined}>
				<ResponsiveDialogBody>Body content</ResponsiveDialogBody>
			</ResponsiveDialog>,
		);

		expect(screen.getByText("Body content")).not.toHaveClass("px-6", "py-4");
	});

	it("never shows the close X on mobile, even when showCloseButton is left at its default", () => {
		isMobile = true;

		render(
			<ResponsiveDialog open onOpenChange={() => undefined}>
				Content
			</ResponsiveDialog>,
		);

		expect(screen.queryByText("Close")).not.toBeInTheDocument();
	});

	it("still shows the close X on desktop by default", () => {
		isMobile = false;

		render(
			<ResponsiveDialog open onOpenChange={() => undefined}>
				Content
			</ResponsiveDialog>,
		);

		expect(screen.getByText("Close")).toBeInTheDocument();
	});

	it("renders nothing at a mobile viewport, since Save/Cancel relocate to the header there", () => {
		isMobile = true;

		render(
			<ResponsiveDialog open onOpenChange={() => undefined}>
				<ResponsiveDialogFooter>Footer content</ResponsiveDialogFooter>
			</ResponsiveDialog>,
		);

		expect(screen.queryByText("Footer content")).toBeNull();
	});

	it("renders its children at a desktop viewport", () => {
		isMobile = false;

		render(
			<ResponsiveDialog open onOpenChange={() => undefined}>
				<ResponsiveDialogFooter>Footer content</ResponsiveDialogFooter>
			</ResponsiveDialog>,
		);

		expect(screen.getByText("Footer content")).toBeInTheDocument();
	});

	it("forwards onKeyDown to the dialog content at a desktop viewport", () => {
		isMobile = false;
		const onKeyDown = vi.fn();

		render(
			<ResponsiveDialog
				open
				onOpenChange={() => undefined}
				onKeyDown={onKeyDown}
			>
				Content
			</ResponsiveDialog>,
		);

		screen
			.getByRole("dialog")
			.dispatchEvent(
				new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
			);

		expect(onKeyDown).toHaveBeenCalledOnce();
	});

	it("forwards onKeyDown to the sheet content at a mobile viewport", () => {
		isMobile = true;
		const onKeyDown = vi.fn();

		render(
			<ResponsiveDialog
				open
				onOpenChange={() => undefined}
				onKeyDown={onKeyDown}
			>
				Content
			</ResponsiveDialog>,
		);

		screen
			.getByRole("dialog")
			.dispatchEvent(
				new KeyboardEvent("keydown", { key: "Enter", bubbles: true }),
			);

		expect(onKeyDown).toHaveBeenCalledOnce();
	});

	it("renders the sheet full screen at a mobile viewport instead of an 85vh bottom sheet", () => {
		isMobile = true;

		render(
			<ResponsiveDialog open onOpenChange={() => undefined}>
				Content
			</ResponsiveDialog>,
		);

		expect(screen.getByRole("dialog")).toHaveClass("h-dvh");
		expect(screen.getByRole("dialog")).not.toHaveClass("max-h-[85vh]");
	});

	it("forwards onEscapeKeyDown to the dialog content at a desktop viewport", () => {
		isMobile = false;
		const onEscapeKeyDown = vi.fn();

		render(
			<ResponsiveDialog
				open
				onOpenChange={() => undefined}
				onEscapeKeyDown={onEscapeKeyDown}
			>
				Content
			</ResponsiveDialog>,
		);

		screen
			.getByRole("dialog")
			.dispatchEvent(
				new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
			);

		expect(onEscapeKeyDown).toHaveBeenCalledOnce();
	});

	it("forwards onEscapeKeyDown to the sheet content at a mobile viewport", () => {
		isMobile = true;
		const onEscapeKeyDown = vi.fn();

		render(
			<ResponsiveDialog
				open
				onOpenChange={() => undefined}
				onEscapeKeyDown={onEscapeKeyDown}
			>
				Content
			</ResponsiveDialog>,
		);

		screen
			.getByRole("dialog")
			.dispatchEvent(
				new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
			);

		expect(onEscapeKeyDown).toHaveBeenCalledOnce();
	});

	it("forwards onInteractOutside to the dialog content at a desktop viewport", async () => {
		isMobile = false;
		const onInteractOutside = vi.fn();

		render(
			<>
				<ResponsiveDialog
					open
					onOpenChange={() => undefined}
					onInteractOutside={onInteractOutside}
				>
					Content
				</ResponsiveDialog>
				<button type="button">Outside</button>
			</>,
		);
		await new Promise((resolve) => setTimeout(resolve, 0));

		fireEvent.pointerDown(screen.getByText("Outside"));

		expect(onInteractOutside).toHaveBeenCalledOnce();
	});

	it("forwards onInteractOutside to the sheet content at a mobile viewport", async () => {
		isMobile = true;
		const onInteractOutside = vi.fn();

		render(
			<>
				<ResponsiveDialog
					open
					onOpenChange={() => undefined}
					onInteractOutside={onInteractOutside}
				>
					Content
				</ResponsiveDialog>
				<button type="button">Outside</button>
			</>,
		);
		await new Promise((resolve) => setTimeout(resolve, 0));

		fireEvent.pointerDown(screen.getByText("Outside"));

		expect(onInteractOutside).toHaveBeenCalledOnce();
	});
});

describe("ResponsiveDialogHeader", () => {
	it("renders a Close icon button and a Save button at a mobile viewport, given both actions", () => {
		isMobile = true;
		const onClose = vi.fn();
		const onSave = vi.fn();

		render(
			<ResponsiveDialog open onOpenChange={() => undefined}>
				<ResponsiveDialogHeader
					close={{ label: "Cancel", onClick: onClose }}
					save={{ label: "Save", onClick: onSave }}
				>
					<ResponsiveDialogTitle>Edit</ResponsiveDialogTitle>
				</ResponsiveDialogHeader>
			</ResponsiveDialog>,
		);

		fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
		expect(onClose).toHaveBeenCalledOnce();

		fireEvent.click(screen.getByRole("button", { name: "Save" }));
		expect(onSave).toHaveBeenCalledOnce();
	});

	it("disables the Save button at a mobile viewport when save.disabled is true", () => {
		isMobile = true;

		render(
			<ResponsiveDialog open onOpenChange={() => undefined}>
				<ResponsiveDialogHeader
					save={{ label: "Save", onClick: vi.fn(), disabled: true }}
				>
					<ResponsiveDialogTitle>Edit</ResponsiveDialogTitle>
				</ResponsiveDialogHeader>
			</ResponsiveDialog>,
		);

		expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
	});

	it("renders only the Save button, with no Close icon, at a mobile viewport when close is omitted", () => {
		isMobile = true;

		render(
			<ResponsiveDialog open onOpenChange={() => undefined}>
				<ResponsiveDialogHeader save={{ label: "Save", onClick: vi.fn() }}>
					<ResponsiveDialogTitle>Edit</ResponsiveDialogTitle>
				</ResponsiveDialogHeader>
			</ResponsiveDialog>,
		);

		expect(screen.getByRole("button", { name: "Save" })).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();
	});

	it("renders only the Close icon button, with no Save button, at a mobile viewport when save is omitted", () => {
		isMobile = true;

		render(
			<ResponsiveDialog open onOpenChange={() => undefined}>
				<ResponsiveDialogHeader close={{ label: "Close", onClick: vi.fn() }}>
					<ResponsiveDialogTitle>Search</ResponsiveDialogTitle>
				</ResponsiveDialogHeader>
			</ResponsiveDialog>,
		);

		expect(screen.getByRole("button", { name: "Close" })).toBeInTheDocument();
		expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
	});

	it("does not render Close/Save buttons at a desktop viewport, even when both actions are given", () => {
		isMobile = false;

		render(
			<ResponsiveDialog open onOpenChange={() => undefined}>
				<ResponsiveDialogHeader
					close={{ label: "Cancel", onClick: vi.fn() }}
					save={{ label: "Save", onClick: vi.fn() }}
				>
					<ResponsiveDialogTitle>Edit</ResponsiveDialogTitle>
				</ResponsiveDialogHeader>
			</ResponsiveDialog>,
		);

		expect(screen.queryByRole("button", { name: "Cancel" })).toBeNull();
		expect(screen.queryByRole("button", { name: "Save" })).toBeNull();
		expect(screen.getByText("Edit")).toBeInTheDocument();
	});
});

describe("ResponsiveDialogMobileDestructiveRow", () => {
	it("renders its children inside a bordered wrapper at a mobile viewport", () => {
		isMobile = true;

		render(
			<ResponsiveDialog open onOpenChange={() => undefined}>
				<ResponsiveDialogMobileDestructiveRow>
					Remove from Library
				</ResponsiveDialogMobileDestructiveRow>
			</ResponsiveDialog>,
		);

		expect(screen.getByText("Remove from Library")).toHaveClass(
			"border-t",
			"border-border",
		);
	});

	it("renders nothing at a desktop viewport", () => {
		isMobile = false;

		render(
			<ResponsiveDialog open onOpenChange={() => undefined}>
				<ResponsiveDialogMobileDestructiveRow>
					Remove from Library
				</ResponsiveDialogMobileDestructiveRow>
			</ResponsiveDialog>,
		);

		expect(screen.queryByText("Remove from Library")).toBeNull();
	});
});
