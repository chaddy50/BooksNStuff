import { afterEach, describe, expect, it, vi } from "vitest";

function xmlResponse(body: string, { ok = true }: { ok?: boolean } = {}) {
	return { ok, status: ok ? 200 : 500, text: async () => body };
}

function feedWithItem(itemXml: string): string {
	return `<?xml version="1.0" encoding="UTF-8"?>
<rss><channel><title>Test Podcast</title>
<item>${itemXml}</item>
</channel></rss>`;
}

async function fetchEpisodesFromFeed(feedXml: string) {
	const fetchMock = vi.fn().mockResolvedValue(xmlResponse(feedXml));
	vi.stubGlobal("fetch", fetchMock);

	vi.resetModules();
	const itunes = await import("#/features/mediaItemSearch/api/itunes");
	return itunes.fetchPodcastEpisodes("https://example.com/feed.xml");
}

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("fetchPodcastEpisodes", () => {
	it("prefers the episode number stated in the title over a wrong itunes:episode tag", async () => {
		const episodes = await fetchEpisodesFromFeed(
			feedWithItem(`
				<title>Episode 42: The Beginnings of Roman Literature</title>
				<guid isPermaLink="false"><![CDATA[e4423e52a48c56a336bee08e09b7e397]]></guid>
				<itunes:season>4</itunes:season>
				<itunes:episode>1</itunes:episode>
			`),
		);

		expect(episodes[0]?.episodeNumber).toBe(42);
	});

	it("falls back to the itunes:episode tag when the title has no leading episode number", async () => {
		const episodes = await fetchEpisodesFromFeed(
			feedWithItem(`
				<title>A Bonus Episode</title>
				<guid isPermaLink="false"><![CDATA[bonus-guid]]></guid>
				<itunes:episode>5</itunes:episode>
			`),
		);

		expect(episodes[0]?.episodeNumber).toBe(5);
	});
});
