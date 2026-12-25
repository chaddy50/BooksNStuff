import {
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { ExternalSearchResult } from "#/features/mediaItemSearch/api/types";
import { PodcastArcPickerDialog } from "#/features/mediaItemSearch/components/podcastArcPicker/PodcastArcPickerDialog";
import { MediaItemType } from "#/lib/enums";

const { translate } = vi.hoisted(() => ({ translate: (key: string) => key }));
vi.mock("react-i18next", () => ({
	useTranslation: () => ({ t: translate }),
}));

const navigate = vi.fn();
vi.mock("@tanstack/react-router", () => ({
	useNavigate: () => navigate,
}));

vi.mock("#/features/mediaItemSearch/mediaItemSearch", () => ({
	addPodcastArcs: vi.fn(),
	fetchEpisodesForFeed: vi.fn().mockResolvedValue([]),
	getExistingPodcastArcs: vi.fn().mockResolvedValue([]),
}));

const toast = vi.fn();
vi.mock("#/components/hooks/useToast", () => ({
	useToast: () => ({ toast }),
}));

let isMobile = false;
vi.mock("#/components/hooks/useIsMobile", () => ({
	useIsMobile: () => isMobile,
}));

const podcast = {
	title: "Test Podcast",
	coverImageUrl: "https://example.com/cover.jpg",
	metadata: {
		feedUrl: "https://example.com/feed.xml",
		creator: "Test Creator",
		genres: ["History"],
	},
} as unknown as ExternalSearchResult;

const episode70 = {
	guid: "guid-70",
	title: "Show 70",
	episodeNumber: 70,
	durationMinutes: 30,
	publishedAt: "2026-01-01",
};
const episode71 = {
	guid: "guid-71",
	title: "Show 71",
	episodeNumber: 71,
	durationMinutes: 45,
	publishedAt: "2026-01-08",
};
const episode72 = {
	guid: "guid-72",
	title: "Show 72",
	episodeNumber: 72,
	durationMinutes: 50,
	publishedAt: "2026-01-15",
};

afterEach(() => {
	cleanup();
	vi.clearAllMocks();
	isMobile = false;
});

async function renderDialog({
	episodes = [episode70, episode71, episode72],
	existingArcs = [],
	onClose = vi.fn(),
	onArcsCreated = vi.fn(),
	waitForText = "71. Show 71",
}: {
	episodes?: Array<{
		guid: string;
		title: string;
		episodeNumber?: number;
		durationMinutes?: number;
		publishedAt?: string;
	}>;
	existingArcs?: Array<{
		mediaItemId: number;
		arcTitle: string;
		episodeNumbers: number[];
		episodeTitles: string[];
	}>;
	onClose?: () => void;
	onArcsCreated?: () => void;
	waitForText?: string;
} = {}) {
	const { fetchEpisodesForFeed, getExistingPodcastArcs } = await import(
		"#/features/mediaItemSearch/mediaItemSearch"
	);
	vi.mocked(fetchEpisodesForFeed).mockResolvedValue(episodes);
	vi.mocked(getExistingPodcastArcs).mockResolvedValue(existingArcs);

	render(
		<PodcastArcPickerDialog
			mode="add"
			podcast={podcast}
			isOpen
			onClose={onClose}
			onArcsCreated={onArcsCreated}
		/>,
	);
	await screen.findByText(waitForText);
	return { onClose, onArcsCreated };
}

describe("PodcastArcPickerDialog", () => {
	it("gives the dialog an accessible description", () => {
		render(
			<PodcastArcPickerDialog
				mode="add"
				podcast={{
					externalId: "1",
					externalSource: "itunes",
					type: MediaItemType.PODCAST,
					title: "Hardcore History",
					metadata: { feedUrl: "https://example.com/feed.xml" },
				}}
				isOpen
				onClose={vi.fn()}
			/>,
		);

		expect(screen.getByRole("dialog")).toHaveAccessibleDescription(
			"podcast.arcPickerDescription",
		);
	});

	it("marks an episode matching an existing arc's episode number as already in the library instead of hiding it (the guid-matching bug regression)", async () => {
		await renderDialog({
			episodes: [episode70, episode71, episode72],
			existingArcs: [
				{
					mediaItemId: 1,
					arcTitle: "Already Added",
					episodeNumbers: [70],
					episodeTitles: ["A totally different stored title"],
				},
			],
		});

		expect(screen.getByText("70. Show 70")).toBeInTheDocument();
		expect(screen.getByText("podcast.alreadyInLibrary")).toBeInTheDocument();
		expect(screen.getByText("70. Show 70").closest("button")).toBeDisabled();
		expect(
			screen.getByText("71. Show 71").closest("button"),
		).not.toBeDisabled();
	});

	it("right-aligns the already-in-library badge with the same grid layout existing-arc rows use", async () => {
		await renderDialog({
			episodes: [episode70, episode71, episode72],
			existingArcs: [
				{
					mediaItemId: 1,
					arcTitle: "Already Added",
					episodeNumbers: [70],
					episodeTitles: ["A totally different stored title"],
				},
			],
		});

		expect(
			screen.getByText("podcast.alreadyInLibrary").parentElement,
		).toHaveClass("grid-cols-[1fr_auto]");
	});

	it("stretches the episode row's title/badge grid to the full row width so the already-in-library badge lands flush right regardless of title length", async () => {
		await renderDialog({
			episodes: [episode70, episode71, episode72],
			existingArcs: [
				{
					mediaItemId: 1,
					arcTitle: "Already Added",
					episodeNumbers: [70],
					episodeTitles: ["A totally different stored title"],
				},
			],
		});

		const badgeRow = screen.getByText("podcast.alreadyInLibrary").parentElement;
		expect(badgeRow?.parentElement).toHaveClass("flex-1");
	});

	it("marks an episode matching an existing arc only by title as already in the library instead of hiding it", async () => {
		const numberlessEpisode = {
			guid: "guid-numberless",
			title: "A Special Episode",
			durationMinutes: 20,
			publishedAt: "2026-02-01",
		};
		await renderDialog({
			episodes: [episode70, numberlessEpisode],
			existingArcs: [
				{
					mediaItemId: 1,
					arcTitle: "Already Added",
					episodeNumbers: [],
					episodeTitles: ["A Special Episode"],
				},
			],
			waitForText: "70. Show 70",
		});

		expect(screen.getByText("A Special Episode")).toBeInTheDocument();
		expect(
			screen.getByText("A Special Episode").closest("button"),
		).toBeDisabled();
	});

	it("collapses a multi-episode existing arc into one summary row instead of listing each of its episodes", async () => {
		await renderDialog({
			episodes: [episode70, episode71, episode72],
			existingArcs: [
				{
					mediaItemId: 1,
					arcTitle: "Blueprint for Armageddon",
					episodeNumbers: [70, 71],
					episodeTitles: ["Show 70", "Show 71"],
				},
			],
			waitForText: "Blueprint for Armageddon",
		});

		expect(screen.getByText("Blueprint for Armageddon")).toBeInTheDocument();
		expect(
			screen.getByText((content) => content.includes("1h 15m")),
		).toBeInTheDocument();
		expect(screen.queryByText("70. Show 70")).not.toBeInTheDocument();
		expect(screen.queryByText("71. Show 71")).not.toBeInTheDocument();
		expect(screen.getByText("72. Show 72")).toBeInTheDocument();

		fireEvent.click(
			screen.getByRole("button", { name: "podcast.showEpisodes" }),
		);

		expect(screen.getByText("70. Show 70")).toBeInTheDocument();
		expect(screen.getByText(/30m/)).toBeInTheDocument();
		expect(screen.getByText("71. Show 71")).toBeInTheDocument();
		expect(screen.getByText(/45m/)).toBeInTheDocument();

		fireEvent.click(
			screen.getByRole("button", { name: "podcast.hideEpisodes" }),
		);
		expect(screen.queryByText("70. Show 70")).not.toBeInTheDocument();
	});

	it("keeps a single-episode existing arc's episode shown individually rather than collapsing it", async () => {
		await renderDialog({
			episodes: [episode70, episode71, episode72],
			existingArcs: [
				{
					mediaItemId: 1,
					arcTitle: "A Single-Episode Arc",
					episodeNumbers: [70],
					episodeTitles: ["Show 70"],
				},
			],
		});

		expect(screen.queryByText("A Single-Episode Arc")).not.toBeInTheDocument();
		expect(screen.getByText("70. Show 70")).toBeInTheDocument();
		expect(screen.getByText("70. Show 70").closest("button")).toBeDisabled();
	});

	it("shows a newly queued individual arc inline with a New badge instead of removing it from view", async () => {
		await renderDialog();

		fireEvent.click(screen.getByText("70. Show 70"));
		fireEvent.click(
			screen.getByRole("button", { name: "podcast.addSelectedAsArc" }),
		);

		expect(screen.getByText("podcast.newArcBadge")).toBeInTheDocument();
		expect(screen.getByText("Show 70")).toBeInTheDocument();
		expect(screen.queryByText("70. Show 70")).not.toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: "podcast.renameQueuedArc" }),
		).toBeInTheDocument();
	});

	it("places the New badge to the right of the rename and remove buttons", async () => {
		await renderDialog();

		fireEvent.click(screen.getByText("70. Show 70"));
		fireEvent.click(
			screen.getByRole("button", { name: "podcast.addSelectedAsArc" }),
		);

		const removeButton = screen.getByRole("button", {
			name: "podcast.removeFromQueue",
		});
		const newBadge = screen.getByText("podcast.newArcBadge");

		expect(
			removeButton.compareDocumentPosition(newBadge) &
				Node.DOCUMENT_POSITION_FOLLOWING,
		).toBeTruthy();
	});

	it("collapses a newly queued multi-episode arc into one summary row with a New badge, but leaves it expanded by default", async () => {
		await renderDialog();

		fireEvent.click(screen.getByText("70. Show 70"));
		fireEvent.click(screen.getByText("71. Show 71"));
		fireEvent.click(
			screen.getByRole("button", { name: "podcast.groupSelectedIntoArc" }),
		);

		expect(screen.getAllByText("podcast.newArcBadge")).toHaveLength(1);
		expect(screen.getByText("Show 70")).toBeInTheDocument();
		expect(screen.getByText("72. Show 72")).toBeInTheDocument();
		expect(
			screen.getByText((content) => content.includes("1h 15m")),
		).toBeInTheDocument();

		// Expanded by default, rather than requiring a click to reveal its episodes.
		expect(screen.getByText("71. Show 71")).toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: "podcast.hideEpisodes" }),
		).toBeInTheDocument();
	});

	it("shows a newly created multi-episode arc's episodes right away, and lets the user remove one back to the checklist", async () => {
		await renderDialog();

		fireEvent.click(screen.getByText("70. Show 70"));
		fireEvent.click(screen.getByText("71. Show 71"));
		fireEvent.click(
			screen.getByRole("button", { name: "podcast.groupSelectedIntoArc" }),
		);

		expect(screen.getByText("70. Show 70")).toBeInTheDocument();
		expect(screen.getByText("71. Show 71")).toBeInTheDocument();

		// Index 0 is the whole-arc remove button; 1 and 2 are the per-episode
		// removes inside the expanded list, in ascending order (70, then 71).
		const removeButtons = screen.getAllByRole("button", {
			name: "podcast.removeFromQueue",
		});
		expect(removeButtons).toHaveLength(3);
		fireEvent.click(removeButtons[2]);

		expect(screen.getByText("71. Show 71")).toBeInTheDocument();
		expect(screen.getByText("Show 70")).toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: "podcast.hideEpisodes" }),
		).not.toBeInTheDocument();
	});

	it("lets the user collapse a newly created arc's episode list back down via its chevron", async () => {
		await renderDialog();

		fireEvent.click(screen.getByText("70. Show 70"));
		fireEvent.click(screen.getByText("71. Show 71"));
		fireEvent.click(
			screen.getByRole("button", { name: "podcast.groupSelectedIntoArc" }),
		);

		expect(screen.getByText("71. Show 71")).toBeInTheDocument();
		fireEvent.click(
			screen.getByRole("button", { name: "podcast.hideEpisodes" }),
		);

		expect(screen.queryByText("71. Show 71")).not.toBeInTheDocument();
	});

	it("renames a newly queued arc directly from its inline row", async () => {
		await renderDialog();

		fireEvent.click(screen.getByText("70. Show 70"));
		fireEvent.click(
			screen.getByRole("button", { name: "podcast.addSelectedAsArc" }),
		);

		expect(screen.queryByDisplayValue("Show 70")).not.toBeInTheDocument();
		fireEvent.click(
			screen.getByRole("button", { name: "podcast.renameQueuedArc" }),
		);

		fireEvent.change(screen.getByDisplayValue("Show 70"), {
			target: { value: "Renamed Arc" },
		});

		expect(screen.getByDisplayValue("Renamed Arc")).toBeInTheDocument();

		fireEvent.keyDown(screen.getByDisplayValue("Renamed Arc"), {
			key: "Enter",
		});
		expect(screen.queryByDisplayValue("Renamed Arc")).not.toBeInTheDocument();
		expect(screen.getByText("Renamed Arc")).toBeInTheDocument();
	});

	it("deletes a newly queued arc from its inline row and returns its episode to the checklist", async () => {
		await renderDialog();

		fireEvent.click(screen.getByText("70. Show 70"));
		fireEvent.click(
			screen.getByRole("button", { name: "podcast.addSelectedAsArc" }),
		);
		expect(screen.getByText("podcast.newArcBadge")).toBeInTheDocument();

		fireEvent.click(
			screen.getByRole("button", { name: "podcast.removeFromQueue" }),
		);

		expect(screen.queryByText("podcast.newArcBadge")).not.toBeInTheDocument();
		expect(screen.getByText("70. Show 70")).toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: "podcast.createArcsButton" }),
		).toBeDisabled();
	});

	it("skips an already-queued episode when shift-click selects a range spanning over it", async () => {
		const { addPodcastArcs } = await import(
			"#/features/mediaItemSearch/mediaItemSearch"
		);
		vi.mocked(addPodcastArcs).mockResolvedValue({
			seriesId: 1,
			mediaItemIds: [1],
		});
		await renderDialog({
			episodes: [episode70, episode71, episode72],
		});

		fireEvent.click(screen.getByText("71. Show 71"));
		fireEvent.click(
			screen.getByRole("button", { name: "podcast.addSelectedAsArc" }),
		);

		fireEvent.click(screen.getByText("70. Show 70"));
		fireEvent.click(screen.getByText("72. Show 72"), { shiftKey: true });
		fireEvent.click(
			screen.getByRole("button", { name: "podcast.groupSelectedIntoArc" }),
		);

		fireEvent.click(
			screen.getByRole("button", { name: "podcast.createArcsButton" }),
		);

		await waitFor(() => expect(addPodcastArcs).toHaveBeenCalledTimes(1));
		expect(addPodcastArcs).toHaveBeenCalledWith({
			data: expect.objectContaining({
				arcs: expect.arrayContaining([
					expect.objectContaining({
						episodeGuids: ["guid-70", "guid-72"],
					}),
				]),
			}),
		});
	});

	it("skips a claimed episode when shift-click selects a range spanning over it", async () => {
		const { addPodcastArcs } = await import(
			"#/features/mediaItemSearch/mediaItemSearch"
		);
		vi.mocked(addPodcastArcs).mockResolvedValue({
			seriesId: 1,
			mediaItemIds: [1],
		});
		await renderDialog({
			episodes: [episode70, episode71, episode72],
			existingArcs: [
				{
					mediaItemId: 1,
					arcTitle: "Already Added",
					episodeNumbers: [71],
					episodeTitles: ["Already Added"],
				},
			],
		});

		fireEvent.click(screen.getByText("70. Show 70"));
		fireEvent.click(screen.getByText("72. Show 72"), { shiftKey: true });
		fireEvent.click(
			screen.getByRole("button", { name: "podcast.groupSelectedIntoArc" }),
		);

		fireEvent.click(
			screen.getByRole("button", { name: "podcast.createArcsButton" }),
		);

		await waitFor(() => expect(addPodcastArcs).toHaveBeenCalledTimes(1));
		expect(addPodcastArcs).toHaveBeenCalledWith({
			data: expect.objectContaining({
				arcs: expect.arrayContaining([
					expect.objectContaining({
						episodeGuids: ["guid-70", "guid-72"],
					}),
				]),
			}),
		});
	});

	it("queues every remaining episode as an individual arc when Add All is clicked", async () => {
		await renderDialog();

		fireEvent.click(
			screen.getByRole("button", { name: "podcast.addAllRemaining" }),
		);

		expect(screen.queryByText("70. Show 70")).not.toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: "podcast.addAllRemaining" }),
		).not.toBeInTheDocument();

		expect(screen.getAllByText("podcast.newArcBadge")).toHaveLength(3);
		expect(screen.getByText("Show 70")).toBeInTheDocument();
		expect(screen.getByText("Show 71")).toBeInTheDocument();
		expect(screen.getByText("Show 72")).toBeInTheDocument();
	});

	it("places Add all remaining after the episode list instead of above the search box", async () => {
		await renderDialog();

		const searchInput = screen.getByPlaceholderText(
			"podcast.searchEpisodesPlaceholder",
		);
		const addAllButton = screen.getByRole("button", {
			name: "podcast.addAllRemaining",
		});

		expect(
			searchInput.compareDocumentPosition(addAllButton) &
				Node.DOCUMENT_POSITION_FOLLOWING,
		).toBeTruthy();
	});

	it("keeps the dialog's fixed-height class the same before and after selecting an episode", async () => {
		await renderDialog();
		const dialog = screen.getByRole("dialog");
		expect(dialog).toHaveClass("h-[36rem]");

		fireEvent.click(screen.getByText("70. Show 70"));
		expect(dialog).toHaveClass("h-[36rem]");

		fireEvent.click(screen.getByText("71. Show 71"));
		expect(dialog).toHaveClass("h-[36rem]");
	});

	it("lets the episode list flex to fill the fixed-height dialog instead of capping its own height", async () => {
		await renderDialog();

		const listContainer = screen
			.getByText("70. Show 70")
			.closest("button")?.parentElement;

		expect(listContainer).toHaveClass("flex-1");
		expect(listContainer).not.toHaveClass("max-h-[28rem]");
	});

	it("displays episodes in ascending episode-number order regardless of feed order", async () => {
		await renderDialog({
			episodes: [episode72, episode70, episode71],
			waitForText: "70. Show 70",
		});

		const episodeTitles = screen.getAllByText(/^\d+\. Show \d+$/);
		expect(episodeTitles.map((element) => element.textContent)).toEqual([
			"70. Show 70",
			"71. Show 71",
			"72. Show 72",
		]);
	});

	it("filters the episode list down to titles matching the search query", async () => {
		await renderDialog();

		fireEvent.change(
			screen.getByPlaceholderText("podcast.searchEpisodesPlaceholder"),
			{ target: { value: "71" } },
		);

		expect(screen.getByText("71. Show 71")).toBeInTheDocument();
		expect(screen.queryByText("70. Show 70")).not.toBeInTheDocument();
		expect(screen.queryByText("72. Show 72")).not.toBeInTheDocument();
	});

	it("shows a no-matches message when the search query matches no episodes", async () => {
		await renderDialog();

		fireEvent.change(
			screen.getByPlaceholderText("podcast.searchEpisodesPlaceholder"),
			{ target: { value: "no such episode" } },
		);

		expect(screen.getByText("podcast.noMatchingEpisodes")).toBeInTheDocument();
	});

	it("hides the subscriber feed link when episodes are found for the podcast", async () => {
		await renderDialog();

		expect(
			screen.queryByText("podcast.useSubscriberFeed"),
		).not.toBeInTheDocument();
	});

	it("only offers the subscriber feed link once no episodes are found for the podcast", async () => {
		await renderDialog({
			episodes: [],
			waitForText: "podcast.noEpisodes",
		});

		expect(screen.getByText("podcast.useSubscriberFeed")).toBeInTheDocument();
	});

	it("keeps Create disabled until an arc is queued", async () => {
		await renderDialog();

		expect(
			screen.getByRole("button", { name: "podcast.createArcsButton" }),
		).toBeDisabled();

		fireEvent.click(screen.getByText("70. Show 70"));
		fireEvent.click(
			screen.getByRole("button", { name: "podcast.addSelectedAsArc" }),
		);

		expect(
			screen.getByRole("button", { name: "podcast.createArcsButton" }),
		).not.toBeDisabled();
	});

	it("queues multiple shift-clicked episodes as separate individual arcs", async () => {
		await renderDialog();

		fireEvent.click(screen.getByText("70. Show 70"));
		fireEvent.click(screen.getByText("72. Show 72"), { shiftKey: true });
		fireEvent.click(
			screen.getByRole("button", {
				name: "podcast.addSelectedAsIndividualArcs",
			}),
		);

		expect(screen.getByText("Show 70")).toBeInTheDocument();
		expect(screen.getByText("Show 71")).toBeInTheDocument();
		expect(screen.getByText("Show 72")).toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: "podcast.showEpisodes" }),
		).not.toBeInTheDocument();
	});

	it("adds a single selected episode as an individual arc pre-titled with its own title, with no expand chevron", async () => {
		await renderDialog();

		fireEvent.click(screen.getByText("70. Show 70"));
		fireEvent.click(
			screen.getByRole("button", { name: "podcast.addSelectedAsArc" }),
		);

		expect(screen.getByText("Show 70")).toBeInTheDocument();
		expect(
			screen.queryByRole("button", { name: "podcast.showEpisodes" }),
		).not.toBeInTheDocument();
	});

	it("submits a group's episodes in the same ascending order shown when its episode list is expanded", async () => {
		const { addPodcastArcs } = await import(
			"#/features/mediaItemSearch/mediaItemSearch"
		);
		vi.mocked(addPodcastArcs).mockResolvedValue({
			seriesId: 1,
			mediaItemIds: [1],
		});
		await renderDialog();

		fireEvent.click(screen.getByText("70. Show 70"));
		fireEvent.click(screen.getByText("72. Show 72"), { shiftKey: true });
		fireEvent.click(
			screen.getByRole("button", { name: "podcast.groupSelectedIntoArc" }),
		);

		expect(screen.getByText("70. Show 70")).toBeInTheDocument();
		expect(screen.getByText("71. Show 71")).toBeInTheDocument();
		expect(screen.getByText("72. Show 72")).toBeInTheDocument();

		fireEvent.click(
			screen.getByRole("button", { name: "podcast.renameQueuedArc" }),
		);
		fireEvent.change(screen.getByDisplayValue("Show 70"), {
			target: { value: "Combined Arc" },
		});
		fireEvent.keyDown(screen.getByDisplayValue("Combined Arc"), {
			key: "Enter",
		});

		fireEvent.click(
			screen.getByRole("button", { name: "podcast.createArcsButton" }),
		);

		await waitFor(() => expect(addPodcastArcs).toHaveBeenCalledTimes(1));
		expect(addPodcastArcs).toHaveBeenCalledWith({
			data: expect.objectContaining({
				arcs: [
					expect.objectContaining({
						arcTitle: "Combined Arc",
						episodeGuids: ["guid-70", "guid-71", "guid-72"],
					}),
				],
			}),
		});
	});

	it("disables Create arcs when a queued entry's title is cleared, and re-enables it once refilled", async () => {
		await renderDialog();

		fireEvent.click(screen.getByText("70. Show 70"));
		fireEvent.click(
			screen.getByRole("button", { name: "podcast.addSelectedAsArc" }),
		);
		expect(
			screen.getByRole("button", { name: "podcast.createArcsButton" }),
		).not.toBeDisabled();

		fireEvent.click(
			screen.getByRole("button", { name: "podcast.renameQueuedArc" }),
		);
		const titleInput = screen.getByDisplayValue("Show 70");
		fireEvent.change(titleInput, { target: { value: "" } });
		expect(
			screen.getByRole("button", { name: "podcast.createArcsButton" }),
		).toBeDisabled();

		fireEvent.change(titleInput, { target: { value: "Combined Arc" } });
		expect(
			screen.getByRole("button", { name: "podcast.createArcsButton" }),
		).not.toBeDisabled();
	});

	it("submits the queue, closes, and navigates to the podcast's series page on success", async () => {
		const { addPodcastArcs } = await import(
			"#/features/mediaItemSearch/mediaItemSearch"
		);
		vi.mocked(addPodcastArcs).mockResolvedValue({
			seriesId: 42,
			mediaItemIds: [1],
		});
		const { onClose, onArcsCreated } = await renderDialog({
			onClose: vi.fn(),
		});

		fireEvent.click(screen.getByText("70. Show 70"));
		fireEvent.click(
			screen.getByRole("button", { name: "podcast.addSelectedAsArc" }),
		);
		fireEvent.click(
			screen.getByRole("button", { name: "podcast.createArcsButton" }),
		);

		await waitFor(() => expect(addPodcastArcs).toHaveBeenCalledTimes(1));
		expect(addPodcastArcs).toHaveBeenCalledWith({
			data: expect.objectContaining({
				podcastTitle: "Test Podcast",
				arcs: [
					expect.objectContaining({
						arcTitle: "Show 70",
						episodeGuids: ["guid-70"],
					}),
				],
			}),
		});
		expect(onClose).toHaveBeenCalled();
		expect(onArcsCreated).toHaveBeenCalled();
		expect(navigate).toHaveBeenCalledWith({
			to: "/series/$seriesId",
			params: { seriesId: "42" },
		});
	});

	it("shows a destructive toast and keeps the queue intact when addPodcastArcs rejects", async () => {
		const { addPodcastArcs } = await import(
			"#/features/mediaItemSearch/mediaItemSearch"
		);
		vi.mocked(addPodcastArcs).mockRejectedValue(new Error("network down"));
		const { onClose } = await renderDialog({ onClose: vi.fn() });

		fireEvent.click(screen.getByText("70. Show 70"));
		fireEvent.click(
			screen.getByRole("button", { name: "podcast.addSelectedAsArc" }),
		);
		fireEvent.click(
			screen.getByRole("button", { name: "podcast.createArcsButton" }),
		);

		await waitFor(() =>
			expect(toast).toHaveBeenCalledWith("podcast.addArcsError", {
				variant: "destructive",
			}),
		);
		expect(onClose).not.toHaveBeenCalled();
		expect(screen.getByText("Show 70")).toBeInTheDocument();
	});

	it("edit mode stages a retitled arc with the newly selected episodes and shows no existing-arcs or queue UI", async () => {
		const { fetchEpisodesForFeed } = await import(
			"#/features/mediaItemSearch/mediaItemSearch"
		);
		vi.mocked(fetchEpisodesForFeed).mockResolvedValue([
			episode70,
			episode71,
			episode72,
		]);
		const onClose = vi.fn();
		const onArcUpdated = vi.fn();

		render(
			<PodcastArcPickerDialog
				mode="edit"
				mediaItemId={1}
				currentArcTitle="Original Title"
				feedUrl="https://example.com/feed.xml"
				currentEpisodeGuids={["guid-70"]}
				podcastTitle="Test Podcast"
				isOpen
				onClose={onClose}
				onArcUpdated={onArcUpdated}
			/>,
		);

		await screen.findByText("70. Show 70");
		expect(
			screen.queryByRole("button", { name: "podcast.addAllRemaining" }),
		).not.toBeInTheDocument();

		fireEvent.click(screen.getByText("71. Show 71"));
		fireEvent.change(
			screen.getByPlaceholderText("podcast.arcTitlePlaceholder"),
			{ target: { value: "Revised Title" } },
		);
		fireEvent.click(
			screen.getByRole("button", { name: "mediaItemDetails.save" }),
		);

		expect(onArcUpdated).toHaveBeenCalledWith(
			"Revised Title",
			expect.objectContaining({
				episodeGuids: ["guid-70", "guid-71"],
			}),
		);
		expect(onClose).toHaveBeenCalled();
	});

	it("does not scroll the episode list when the user manually selects the first episode in add mode", async () => {
		const scrollIntoViewSpy = vi.spyOn(Element.prototype, "scrollIntoView");
		await renderDialog();

		fireEvent.click(screen.getByText("70. Show 70"));

		expect(scrollIntoViewSpy).not.toHaveBeenCalled();
	});

	it("scrolls the first pre-selected episode into view when editing an existing arc", async () => {
		const scrollIntoViewSpy = vi.spyOn(Element.prototype, "scrollIntoView");
		const { fetchEpisodesForFeed } = await import(
			"#/features/mediaItemSearch/mediaItemSearch"
		);
		vi.mocked(fetchEpisodesForFeed).mockResolvedValue([
			episode70,
			episode71,
			episode72,
		]);

		render(
			<PodcastArcPickerDialog
				mode="edit"
				mediaItemId={1}
				currentArcTitle="Original Title"
				feedUrl="https://example.com/feed.xml"
				currentEpisodeGuids={["guid-70"]}
				podcastTitle="Test Podcast"
				isOpen
				onClose={vi.fn()}
			/>,
		);

		await screen.findByText("70. Show 70");

		expect(scrollIntoViewSpy).toHaveBeenCalled();
	});

	it("renders a full-screen activity on a narrow viewport", async () => {
		isMobile = true;
		await renderDialog();

		expect(screen.getByRole("button", { name: "Close" })).toBeInTheDocument();
		expect(
			screen.getByRole("button", { name: "podcast.createArcsButton" }),
		).toBeInTheDocument();
	});

	it("closes the dialog from the mobile activity's close control", async () => {
		isMobile = true;
		const { onClose } = await renderDialog();

		fireEvent.click(screen.getByRole("button", { name: "Close" }));

		expect(onClose).toHaveBeenCalled();
	});

	it("submits the batch from the mobile activity's pinned primary action", async () => {
		isMobile = true;
		const { addPodcastArcs } = await import(
			"#/features/mediaItemSearch/mediaItemSearch"
		);
		vi.mocked(addPodcastArcs).mockResolvedValue({
			seriesId: 7,
			mediaItemIds: [1],
		});
		const { onClose } = await renderDialog({ onClose: vi.fn() });

		fireEvent.click(screen.getByText("70. Show 70"));
		fireEvent.click(
			screen.getByRole("button", { name: "podcast.addSelectedAsArc" }),
		);
		fireEvent.click(
			screen.getByRole("button", { name: "podcast.createArcsButton" }),
		);

		await waitFor(() => expect(addPodcastArcs).toHaveBeenCalledTimes(1));
		expect(onClose).toHaveBeenCalled();
	});

	it("keeps edit mode on the plain centered dialog even on a narrow viewport", async () => {
		isMobile = true;
		const { fetchEpisodesForFeed } = await import(
			"#/features/mediaItemSearch/mediaItemSearch"
		);
		vi.mocked(fetchEpisodesForFeed).mockResolvedValue([
			episode70,
			episode71,
			episode72,
		]);

		render(
			<PodcastArcPickerDialog
				mode="edit"
				mediaItemId={1}
				currentArcTitle="Original Title"
				feedUrl="https://example.com/feed.xml"
				currentEpisodeGuids={["guid-70"]}
				podcastTitle="Test Podcast"
				isOpen
				onClose={vi.fn()}
				onArcUpdated={vi.fn()}
			/>,
		);

		await screen.findByText("70. Show 70");
		expect(
			screen.getByRole("button", { name: "mediaItemDetails.save" }),
		).toBeInTheDocument();
	});
});
