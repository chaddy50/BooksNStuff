import {
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { EditSeriesDialog } from "#/features/screens/seriesDetails/components/EditSeriesDialog";
import type { SeriesDetails } from "#/features/screens/seriesDetails/seriesDetails";
import { MediaItemStatus } from "#/lib/enums";

let isMobile = false;

vi.mock("#/components/hooks/useIsMobile", () => ({
	useIsMobile: () => isMobile,
}));

vi.mock("react-i18next", () => ({
	useTranslation: () => ({ t: (key: string) => key }),
}));

const invalidate = vi.fn();
vi.mock("@tanstack/react-router", () => ({
	useRouter: () => ({ invalidate }),
}));

vi.mock("#/features/screens/seriesDetails/seriesDetails", () => ({
	updateSeriesMetadata: vi.fn(),
	updateSeriesStatus: vi.fn(),
}));

const toast = vi.fn();
vi.mock("#/components/hooks/useToast", () => ({
	useToast: () => ({ toast }),
}));

const SERIES_DETAILS = {
	id: 1,
	name: "The Expanse",
	description: "A sprawling space opera.",
	status: MediaItemStatus.BACKLOG,
	nextItemStatus: null,
	isOngoing: false,
	items: [{ status: MediaItemStatus.BACKLOG }],
} as unknown as SeriesDetails;

const seriesDetails = {
	id: 9,
	name: "The Expanse",
	description: "",
	status: MediaItemStatus.BACKLOG,
	nextItemStatus: null,
	isOngoing: false,
	items: [{ status: MediaItemStatus.BACKLOG }],
} as unknown as SeriesDetails;

function openDialog(
	details: SeriesDetails,
	options: { onRequestDelete?: () => void; isDeleting?: boolean } = {},
) {
	const { onRequestDelete = vi.fn(), isDeleting = false } = options;
	render(
		<EditSeriesDialog
			seriesDetails={details}
			onRequestDelete={onRequestDelete}
			isDeleting={isDeleting}
		/>,
	);
	fireEvent.click(screen.getByLabelText("seriesDetails.edit"));
}

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
	isMobile = false;
});

describe("EditSeriesDialog", () => {
	it("gives the dialog an accessible description", () => {
		openDialog(SERIES_DETAILS);

		expect(screen.getByRole("dialog")).toHaveAccessibleDescription(
			"seriesDetails.editDescription",
		);
	});

	it("shows a destructive toast with the failure message and stays open when updateSeriesMetadata rejects", async () => {
		const { updateSeriesMetadata } = await import(
			"#/features/screens/seriesDetails/seriesDetails"
		);
		vi.mocked(updateSeriesMetadata).mockRejectedValue(
			new Error("Name already in use."),
		);

		openDialog(seriesDetails);
		fireEvent.click(screen.getByText("common.save"));

		await waitFor(() =>
			expect(toast).toHaveBeenCalledWith("Name already in use.", {
				variant: "destructive",
			}),
		);
		expect(screen.getByText("seriesDetails.edit")).toBeInTheDocument();
	});

	it("saves a status change immediately, without clicking Save", async () => {
		const { updateSeriesStatus } = await import(
			"#/features/screens/seriesDetails/seriesDetails"
		);
		vi.mocked(updateSeriesStatus).mockResolvedValue();

		openDialog(seriesDetails);
		fireEvent.click(screen.getAllByRole("combobox")[0]);
		fireEvent.click(screen.getByText("status.in_progress"));

		await waitFor(() => {
			expect(updateSeriesStatus).toHaveBeenCalledWith({
				data: { seriesId: 9, status: MediaItemStatus.IN_PROGRESS },
			});
		});
		expect(invalidate).toHaveBeenCalled();
	});

	it("never renders a separate Next Item control — nextItemStatus is derived, not manually editable", () => {
		openDialog(seriesDetails);

		expect(screen.getAllByRole("combobox")).toHaveLength(1);
		expect(screen.queryByText("nextItemStatus.label")).not.toBeInTheDocument();
	});

	it("shows a destructive toast when a status update fails", async () => {
		const { updateSeriesStatus } = await import(
			"#/features/screens/seriesDetails/seriesDetails"
		);
		vi.mocked(updateSeriesStatus).mockRejectedValue(new Error("down"));

		openDialog(seriesDetails);
		fireEvent.click(screen.getAllByRole("combobox")[0]);
		fireEvent.click(screen.getByText("status.in_progress"));

		await waitFor(() =>
			expect(toast).toHaveBeenCalledWith("seriesDetails.statusUpdateFailed", {
				variant: "destructive",
			}),
		);
		expect(screen.getByRole("dialog")).toBeInTheDocument();
	});

	it("calls onRequestDelete when the delete button is clicked", () => {
		const onRequestDelete = vi.fn();
		openDialog(seriesDetails, { onRequestDelete });

		fireEvent.click(screen.getByText("seriesDetails.delete"));

		expect(onRequestDelete).toHaveBeenCalled();
	});

	it("disables the delete button while deleting", () => {
		openDialog(seriesDetails, { isDeleting: true });

		expect(
			screen.getByText("seriesDetails.delete").closest("button"),
		).toBeDisabled();
	});

	it("shows the Ongoing switch checked when the series is marked Ongoing", () => {
		openDialog({ ...seriesDetails, isOngoing: true });

		expect(screen.getByRole("switch")).toBeChecked();
		expect(screen.getByText("seriesDetails.ongoing")).toBeInTheDocument();
	});

	it("shows the Ongoing switch unchecked when the series is not marked Ongoing", () => {
		openDialog({ ...seriesDetails, isOngoing: false });

		expect(screen.getByRole("switch")).not.toBeChecked();
	});

	it("saves the toggled Ongoing value", async () => {
		const { updateSeriesMetadata } = await import(
			"#/features/screens/seriesDetails/seriesDetails"
		);
		vi.mocked(updateSeriesMetadata).mockResolvedValue();

		openDialog({ ...seriesDetails, isOngoing: false });
		fireEvent.click(screen.getByRole("switch"));
		fireEvent.click(screen.getByText("common.save"));

		await waitFor(() => {
			expect(updateSeriesMetadata).toHaveBeenCalledWith({
				data: {
					seriesId: 9,
					name: "The Expanse",
					description: undefined,
					isOngoing: true,
				},
			});
		});
	});

	it("closes the dialog from the header's Close button at a mobile viewport", () => {
		isMobile = true;
		openDialog(seriesDetails);
		expect(screen.getByRole("dialog")).toBeInTheDocument();

		fireEvent.click(screen.getByRole("button", { name: "common.cancel" }));

		expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
	});

	it("saves from the header's Save button at a mobile viewport", async () => {
		isMobile = true;
		const { updateSeriesMetadata } = await import(
			"#/features/screens/seriesDetails/seriesDetails"
		);
		vi.mocked(updateSeriesMetadata).mockResolvedValue();

		openDialog(seriesDetails);
		fireEvent.click(screen.getByRole("button", { name: "common.save" }));

		await waitFor(() => expect(updateSeriesMetadata).toHaveBeenCalledTimes(1));
	});

	it("shows Delete at the end of the scrollable body at a mobile viewport", () => {
		isMobile = true;
		openDialog(seriesDetails);

		expect(screen.getByText("seriesDetails.delete")).toBeInTheDocument();
	});
});
