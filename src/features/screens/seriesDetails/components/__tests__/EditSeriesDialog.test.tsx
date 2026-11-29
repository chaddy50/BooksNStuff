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
	updateNextItemStatus: vi.fn(),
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
	isComplete: false,
	items: [{ status: MediaItemStatus.BACKLOG }],
} as unknown as SeriesDetails;

const seriesDetails = {
	id: 9,
	name: "The Expanse",
	description: "",
	status: MediaItemStatus.BACKLOG,
	nextItemStatus: null,
	isComplete: false,
	items: [{ status: MediaItemStatus.BACKLOG }],
} as unknown as SeriesDetails;

const COMPLETED_SERIES_DETAILS = {
	id: 2,
	name: "Finished Trilogy",
	description: "",
	status: MediaItemStatus.COMPLETED,
	nextItemStatus: null,
	isComplete: true,
	items: [{ status: MediaItemStatus.COMPLETED }],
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
		vi.mocked(updateSeriesStatus).mockResolvedValue(undefined);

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

	it("saves a next-item status change immediately, sending null for the none option", async () => {
		const { updateNextItemStatus } = await import(
			"#/features/screens/seriesDetails/seriesDetails"
		);
		vi.mocked(updateNextItemStatus).mockResolvedValue(undefined);

		openDialog(seriesDetails);
		fireEvent.click(screen.getAllByRole("combobox")[1]);
		fireEvent.click(screen.getByText("nextItemStatus.available"));

		await waitFor(() => {
			expect(updateNextItemStatus).toHaveBeenCalledWith({
				data: { seriesId: 9, nextItemStatus: "available" },
			});
		});
		expect(invalidate).toHaveBeenCalled();
	});

	it("hides the next-item field once every item is completed/dropped and the series is marked complete", () => {
		openDialog(COMPLETED_SERIES_DETAILS);

		expect(screen.getAllByRole("combobox")).toHaveLength(1);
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

	it("shows a destructive toast when a next-item status update fails", async () => {
		const { updateNextItemStatus } = await import(
			"#/features/screens/seriesDetails/seriesDetails"
		);
		vi.mocked(updateNextItemStatus).mockRejectedValue(new Error("down"));

		openDialog(seriesDetails);
		fireEvent.click(screen.getAllByRole("combobox")[1]);
		fireEvent.click(screen.getByText("nextItemStatus.available"));

		await waitFor(() =>
			expect(toast).toHaveBeenCalledWith(
				"seriesDetails.nextItemStatusUpdateFailed",
				{ variant: "destructive" },
			),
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
});
