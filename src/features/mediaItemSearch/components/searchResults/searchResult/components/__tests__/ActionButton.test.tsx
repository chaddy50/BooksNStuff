import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { TooltipProvider } from "#/components/ui/tooltip";
import type { ExternalSearchResult } from "#/features/mediaItemSearch/api/types";
import { ActionButton } from "#/features/mediaItemSearch/components/searchResults/searchResult/components/ActionButton";
import { MediaItemType } from "#/lib/enums";

vi.mock("react-i18next", () => ({
	useTranslation: () => ({ t: (key: string) => key }),
}));

const navigate = vi.fn();

vi.mock("@tanstack/react-router", () => ({
	useNavigate: () => navigate,
}));

const toast = vi.fn();

vi.mock("#/components/hooks/useToast", () => ({
	useToast: () => ({ toast }),
}));

vi.mock("#/features/mediaItemSearch/mediaItemSearch", () => ({
	addToLibrary: vi.fn(),
}));

const { podcastArcPickerDialogMock } = vi.hoisted(() => ({
	podcastArcPickerDialogMock: vi.fn(
		(_props: { onArcsCreated: () => void }) => null,
	),
}));
vi.mock(
	"#/features/mediaItemSearch/components/podcastArcPicker/PodcastArcPickerDialog",
	() => ({
		PodcastArcPickerDialog: podcastArcPickerDialogMock,
	}),
);

const baseResult: ExternalSearchResult = {
	externalId: "123",
	externalSource: "tmdb",
	type: MediaItemType.MOVIE,
	title: "Dune",
	metadata: {},
};

function renderActionButton(result: ExternalSearchResult) {
	return render(
		<TooltipProvider>
			<ActionButton result={result} onClose={vi.fn()} />
		</TooltipProvider>,
	);
}

afterEach(cleanup);
afterEach(() => navigate.mockClear());
afterEach(() => toast.mockClear());
afterEach(() => podcastArcPickerDialogMock.mockClear());

describe("ActionButton", () => {
	it("navigates with the result's suggested genres as router state", async () => {
		const { addToLibrary } = await import(
			"#/features/mediaItemSearch/mediaItemSearch"
		);
		vi.mocked(addToLibrary).mockResolvedValue({ mediaItemId: 55 });

		renderActionButton({
			...baseResult,
			metadata: { genres: ["Fantasy", "Mystery"] },
		});
		fireEvent.click(
			screen.getByRole("button", { name: "search.addToLibrary" }),
		);

		await vi.waitFor(() =>
			expect(navigate).toHaveBeenCalledWith({
				to: "/mediaItemDetails/$mediaItemId",
				params: { mediaItemId: "55" },
				state: { genreSuggestions: ["Fantasy", "Mystery"] },
			}),
		);
	});

	it("navigates with an empty genre suggestion list when the result has none", async () => {
		const { addToLibrary } = await import(
			"#/features/mediaItemSearch/mediaItemSearch"
		);
		vi.mocked(addToLibrary).mockResolvedValue({ mediaItemId: 56 });

		renderActionButton(baseResult);
		fireEvent.click(
			screen.getByRole("button", { name: "search.addToLibrary" }),
		);

		await vi.waitFor(() =>
			expect(navigate).toHaveBeenCalledWith({
				to: "/mediaItemDetails/$mediaItemId",
				params: { mediaItemId: "56" },
				state: { genreSuggestions: [] },
			}),
		);
	});

	it("shows a destructive toast and stops showing the pending state when adding fails", async () => {
		const { addToLibrary } = await import(
			"#/features/mediaItemSearch/mediaItemSearch"
		);
		vi.mocked(addToLibrary).mockRejectedValue(new Error("Network error"));

		renderActionButton(baseResult);
		fireEvent.click(
			screen.getByRole("button", { name: "search.addToLibrary" }),
		);

		await vi.waitFor(() =>
			expect(toast).toHaveBeenCalledWith("search.addToLibraryError", {
				variant: "destructive",
			}),
		);
		expect(navigate).not.toHaveBeenCalled();
		expect(
			screen.getByRole("button", { name: "search.addToLibrary" }),
		).toBeInTheDocument();
	});

	it("shows an Add to Library button for a non-podcast result", () => {
		renderActionButton(baseResult);
		expect(
			screen.getByRole("button", { name: "search.addToLibrary" }),
		).toBeInTheDocument();
	});

	it("shows an Add Arc button for a podcast result", () => {
		renderActionButton({ ...baseResult, type: MediaItemType.PODCAST });
		expect(
			screen.getByRole("button", { name: "podcast.addArc" }),
		).toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: "search.addToLibrary" }),
		).not.toBeInTheDocument();
	});

	it("wires the picker's onArcsCreated to the outer onClose, so the whole quick-switcher dismisses once arcs are created", () => {
		const onClose = vi.fn();
		render(
			<TooltipProvider>
				<ActionButton
					result={{ ...baseResult, type: MediaItemType.PODCAST }}
					onClose={onClose}
				/>
			</TooltipProvider>,
		);
		fireEvent.click(screen.getByRole("button", { name: "podcast.addArc" }));

		const latestProps = podcastArcPickerDialogMock.mock.calls.at(-1)?.[0];
		latestProps?.onArcsCreated();

		expect(onClose).toHaveBeenCalled();
	});
});
