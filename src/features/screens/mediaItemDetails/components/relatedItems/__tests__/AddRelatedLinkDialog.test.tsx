import {
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { TooltipProvider } from "#/components/ui/tooltip";
import { AddRelatedLinkDialog } from "../AddRelatedLinkDialog";

vi.mock("react-i18next", () => ({
	useTranslation: () => ({ t: (key: string) => key }),
}));

const invalidate = vi.fn();
const onOpenChange = vi.fn();
vi.mock("@tanstack/react-router", () => ({
	useRouter: () => ({ invalidate }),
}));

const addResourceLink = vi.fn();
vi.mock("#/features/screens/mediaItemDetails/resourceLinks", () => ({
	addResourceLink: (...args: unknown[]) => addResourceLink(...args),
}));

const MEDIA_ITEM_ID = 1;

function renderDialog() {
	return render(
		<TooltipProvider>
			<AddRelatedLinkDialog
				mediaItemId={MEDIA_ITEM_ID}
				isOpen
				onOpenChange={onOpenChange}
			/>
		</TooltipProvider>,
	);
}

function typeUrl(url: string) {
	fireEvent.change(screen.getByRole("textbox"), { target: { value: url } });
}

function submit() {
	fireEvent.click(
		screen.getByRole("button", { name: "relatedItems.linkAddButton" }),
	);
}

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
});

describe("AddRelatedLinkDialog", () => {
	it("adds the link, refreshes the page, and clears the input without closing the dialog", async () => {
		addResourceLink.mockResolvedValue(undefined);
		renderDialog();

		typeUrl("https://newyorker.com/darcy");
		submit();

		await waitFor(() => {
			expect(addResourceLink).toHaveBeenCalledWith({
				data: {
					mediaItemId: MEDIA_ITEM_ID,
					url: "https://newyorker.com/darcy",
				},
			});
			expect(invalidate).toHaveBeenCalled();
		});
		expect(screen.getByRole("textbox")).toHaveValue("");
		expect(onOpenChange).not.toHaveBeenCalledWith(false);
	});

	it("shows an inline error for an unparsable URL and never calls addResourceLink", () => {
		renderDialog();

		typeUrl("not a url");
		submit();

		expect(screen.getByText("relatedItems.linkInvalidUrl")).toBeInTheDocument();
		expect(addResourceLink).not.toHaveBeenCalled();
	});

	it("shows an inline failure message when adding the link fails, keeping the dialog open", async () => {
		addResourceLink.mockRejectedValue(new Error("rejected"));
		renderDialog();

		typeUrl("https://example.com");
		submit();

		expect(
			await screen.findByText("relatedItems.linkAddFailed"),
		).toBeInTheDocument();
		expect(onOpenChange).not.toHaveBeenCalledWith(false);
	});

	it("gives the dialog an accessible description", () => {
		renderDialog();

		expect(screen.getByRole("dialog")).toHaveAccessibleDescription(
			"relatedItems.linkDialogDescription",
		);
	});
});
