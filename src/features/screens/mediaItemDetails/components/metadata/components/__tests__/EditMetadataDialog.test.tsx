import {
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { MediaItemType } from "#/lib/enums";
import { EditMetadataDialog } from "../EditMetadataDialog";

let isMobile = false;

vi.mock("#/components/hooks/useIsMobile", () => ({
	useIsMobile: () => isMobile,
}));

vi.mock("react-i18next", () => ({
	useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock("@tanstack/react-router", () => ({
	useRouter: () => ({ invalidate: vi.fn() }),
}));

vi.mock("#/features/screens/mediaItemDetails/mediaItemDetails", () => ({
	updateMediaItemMetadata: vi.fn().mockResolvedValue(undefined),
	updateMediaItemSeries: vi.fn().mockResolvedValue(undefined),
	updateMediaItemCreator: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("#/lib/genres/genres", () => ({
	saveMediaItemGenre: vi.fn().mockResolvedValue(undefined),
}));

vi.mock("#/lib/tags", () => ({
	saveMediaItemTags: vi.fn().mockResolvedValue(undefined),
}));

const toast = vi.fn();
vi.mock("#/components/hooks/useToast", () => ({
	useToast: () => ({ toast }),
}));

vi.mock("#/features/mediaItemSearch/components/PodcastArcPickerDialog", () => ({
	PodcastArcPickerDialog: () => null,
}));

vi.mock("../editMetadata/SeriesField", () => ({ SeriesField: () => null }));
vi.mock("../editMetadata/MultiCreatorField", () => ({
	MultiCreatorField: () => null,
}));
vi.mock("../editMetadata/GenreField", () => ({ GenreField: () => null }));
vi.mock("../editMetadata/BookFields", () => ({ BookFields: () => null }));
vi.mock("../editMetadata/MovieFields", () => ({ MovieFields: () => null }));
vi.mock("../editMetadata/TvShowFields", () => ({ TvShowFields: () => null }));
vi.mock("../editMetadata/GameFields", () => ({ GameFields: () => null }));
vi.mock("../TagsEditor", () => ({ TagsEditor: () => null }));

const baseMediaItemDetails = {
	id: 1,
	title: "A Memory Called Empire",
	description: null,
	coverImageUrl: null,
	releaseDate: null,
	metadata: null,
	type: MediaItemType.BOOK,
	status: "backlog",
	purchaseStatus: "not_purchased",
	seriesId: null,
	seriesName: null,
	creatorId: null,
	creatorName: null,
	creators: [],
	genreId: null,
	genreName: null,
	tags: [],
	instances: [],
} as unknown as Parameters<typeof EditMetadataDialog>[0]["mediaItemDetails"];

const mediaItemDetails = baseMediaItemDetails;

function renderEditMetadataDialog(
	propOverrides: Partial<Parameters<typeof EditMetadataDialog>[0]> = {},
) {
	return render(
		<EditMetadataDialog
			mediaItemDetails={mediaItemDetails}
			onSeriesCompletionNeeded={vi.fn()}
			onRequestDelete={vi.fn()}
			isDeleting={false}
			{...propOverrides}
		/>,
	);
}

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
	isMobile = false;
});

describe("EditMetadataDialog", () => {
	it("shows an Edit trigger with an accessible name", () => {
		renderEditMetadataDialog();

		expect(
			screen.getByRole("button", { name: "mediaItemDetails.edit" }),
		).toBeInTheDocument();
	});

	it("opens the edit dialog when the trigger is clicked", () => {
		renderEditMetadataDialog();

		fireEvent.click(
			screen.getByRole("button", { name: "mediaItemDetails.edit" }),
		);

		expect(screen.getByRole("dialog")).toBeInTheDocument();
	});

	it("always includes status and purchase status fields", () => {
		renderEditMetadataDialog();

		fireEvent.click(
			screen.getByRole("button", { name: "mediaItemDetails.edit" }),
		);

		expect(screen.getAllByRole("combobox")).toHaveLength(2);
	});

	it("uses a theme-aware icon color so the trigger stays visible in light mode", () => {
		renderEditMetadataDialog();

		const trigger = screen.getByRole("button", {
			name: "mediaItemDetails.edit",
		});

		expect(trigger.className).not.toContain("text-white");
		expect(trigger.className).toContain("text-muted-foreground");
	});

	it("gives the dialog an accessible description", () => {
		renderEditMetadataDialog();

		fireEvent.click(
			screen.getByRole("button", { name: "mediaItemDetails.edit" }),
		);

		expect(screen.getByRole("dialog")).toHaveAccessibleDescription(
			"mediaItemDetails.editMetadataDescription",
		);
	});

	it("shows a destructive toast with the failure message and stays open when a chained update rejects", async () => {
		const { updateMediaItemMetadata } = await import(
			"#/features/screens/mediaItemDetails/mediaItemDetails"
		);
		vi.mocked(updateMediaItemMetadata).mockRejectedValueOnce(
			new Error("Title is required."),
		);

		renderEditMetadataDialog();

		fireEvent.click(
			screen.getByRole("button", { name: "mediaItemDetails.edit" }),
		);
		fireEvent.click(screen.getByText("mediaItemDetails.save"));

		await waitFor(() =>
			expect(toast).toHaveBeenCalledWith("Title is required.", {
				variant: "destructive",
			}),
		);
		expect(screen.getByRole("dialog")).toBeInTheDocument();
	});

	it("requests deletion of the whole item when Remove from Library is clicked", () => {
		const onRequestDelete = vi.fn();
		renderEditMetadataDialog({ onRequestDelete });

		fireEvent.click(
			screen.getByRole("button", { name: "mediaItemDetails.edit" }),
		);
		fireEvent.click(screen.getByText("mediaItemDetails.removeFromLibrary"));

		expect(onRequestDelete).toHaveBeenCalledTimes(1);
	});

	it("disables the Remove from Library action while a delete is in progress", () => {
		renderEditMetadataDialog({ isDeleting: true });

		fireEvent.click(
			screen.getByRole("button", { name: "mediaItemDetails.edit" }),
		);

		expect(
			screen.getByText("mediaItemDetails.removeFromLibrary").closest("button"),
		).toBeDisabled();
	});

	it("closes the dialog from the header's Close button at a mobile viewport", () => {
		isMobile = true;
		renderEditMetadataDialog();

		fireEvent.click(
			screen.getByRole("button", { name: "mediaItemDetails.edit" }),
		);
		expect(screen.getByRole("dialog")).toBeInTheDocument();

		fireEvent.click(
			screen.getByRole("button", { name: "mediaItemDetails.cancel" }),
		);

		expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
	});

	it("saves from the header's Save button at a mobile viewport", async () => {
		isMobile = true;
		const { updateMediaItemMetadata } = await import(
			"#/features/screens/mediaItemDetails/mediaItemDetails"
		);
		renderEditMetadataDialog();

		fireEvent.click(
			screen.getByRole("button", { name: "mediaItemDetails.edit" }),
		);
		fireEvent.click(
			screen.getByRole("button", { name: "mediaItemDetails.save" }),
		);

		await waitFor(() =>
			expect(updateMediaItemMetadata).toHaveBeenCalledTimes(1),
		);
	});

	it("shows Remove from Library at the end of the scrollable body at a mobile viewport", () => {
		isMobile = true;
		renderEditMetadataDialog();

		fireEvent.click(
			screen.getByRole("button", { name: "mediaItemDetails.edit" }),
		);

		expect(
			screen.getByText("mediaItemDetails.removeFromLibrary"),
		).toBeInTheDocument();
	});
});
