import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("#/database/index", async () => {
	const { testDb } = await import("#/tests/integration/db");
	return { db: testDb };
});
vi.mock("#/features/screens/auth", () => ({ auth: {} }));
vi.mock("#/features/screens/auth/session", () => ({
	getLoggedInUser: vi.fn(),
	getRequiredUser: vi.fn(),
}));
vi.mock("#/features/mediaItemSearch/api/itunes", () => ({
	fetchPodcastChannelInfo: vi.fn().mockResolvedValue(null),
	fetchPodcastEpisodes: vi.fn().mockResolvedValue([]),
	searchPodcasts: vi.fn().mockResolvedValue([]),
}));

import { MediaItemStatus } from "#/lib/enums";
import { truncateAll } from "#/tests/integration/helpers";
import {
	handleAddPodcastArc,
	handleGetExistingPodcastArcs,
} from "../mediaItemSearch.server";

const USER = "test-user";
const USER_B = "test-user-b";

beforeEach(() => truncateAll());

describe("handleGetExistingPodcastArcs", () => {
	it("returns an empty array for a podcast with no existing arcs", async () => {
		const arcs = await handleGetExistingPodcastArcs("Serial", USER);
		expect(arcs).toEqual([]);
	});

	it("returns one entry per arc with that arc's own episode numbers and titles", async () => {
		await handleAddPodcastArc(
			{
				podcastTitle: "Hardcore History",
				arcTitle: "Blueprint for Armageddon",
				arcMetadata: {
					episodeGuids: ["guid-50", "guid-51"],
					episodeNumbers: [50, 51],
					episodeTitles: [
						"Blueprint for Armageddon I",
						"Blueprint for Armageddon II",
					],
				},
				status: MediaItemStatus.BACKLOG,
			},
			USER,
		);
		await handleAddPodcastArc(
			{
				podcastTitle: "Hardcore History",
				arcTitle: "Supernova in the East",
				arcMetadata: {
					episodeGuids: ["guid-62"],
					episodeNumbers: [62],
					episodeTitles: ["Supernova in the East I"],
				},
				status: MediaItemStatus.BACKLOG,
			},
			USER,
		);

		const arcs = await handleGetExistingPodcastArcs("Hardcore History", USER);

		expect(arcs).toHaveLength(2);
		const blueprint = arcs.find(
			(arc) => arc.arcTitle === "Blueprint for Armageddon",
		);
		const supernova = arcs.find(
			(arc) => arc.arcTitle === "Supernova in the East",
		);
		expect(blueprint?.episodeNumbers).toEqual([50, 51]);
		expect(blueprint?.episodeTitles).toEqual([
			"Blueprint for Armageddon I",
			"Blueprint for Armageddon II",
		]);
		expect(supernova?.episodeNumbers).toEqual([62]);
		expect(supernova?.episodeTitles).toEqual(["Supernova in the East I"]);
	});

	it("orders results by each arc's lowest episode number", async () => {
		await handleAddPodcastArc(
			{
				podcastTitle: "Hardcore History",
				arcTitle: "Supernova in the East",
				arcMetadata: { episodeNumbers: [62], episodeTitles: ["Ep 62"] },
				status: MediaItemStatus.BACKLOG,
			},
			USER,
		);
		await handleAddPodcastArc(
			{
				podcastTitle: "Hardcore History",
				arcTitle: "Blueprint for Armageddon",
				arcMetadata: {
					episodeNumbers: [50, 51],
					episodeTitles: ["Ep 50", "Ep 51"],
				},
				status: MediaItemStatus.BACKLOG,
			},
			USER,
		);

		const arcs = await handleGetExistingPodcastArcs("Hardcore History", USER);
		expect(arcs.map((arc) => arc.arcTitle)).toEqual([
			"Blueprint for Armageddon",
			"Supernova in the East",
		]);
	});

	it("excludes arcs belonging to a different user", async () => {
		await handleAddPodcastArc(
			{
				podcastTitle: "Serial",
				arcTitle: "Season 1",
				arcMetadata: { episodeNumbers: [1], episodeTitles: ["Ep 1"] },
				status: MediaItemStatus.BACKLOG,
			},
			USER_B,
		);

		const arcs = await handleGetExistingPodcastArcs("Serial", USER);
		expect(arcs).toEqual([]);
	});

	it("excludes arcs belonging to a different podcast", async () => {
		await handleAddPodcastArc(
			{
				podcastTitle: "A Different Show",
				arcTitle: "Episode 1",
				arcMetadata: { episodeNumbers: [1], episodeTitles: ["Ep 1"] },
				status: MediaItemStatus.BACKLOG,
			},
			USER,
		);

		const arcs = await handleGetExistingPodcastArcs("Serial", USER);
		expect(arcs).toEqual([]);
	});
});
