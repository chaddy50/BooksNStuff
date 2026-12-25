import type { SeriesItem } from "#/features/screens/seriesDetails/seriesDetails";

export type PodcastArcSeed = {
	feedUrl: string;
	coverImageUrl?: string;
	creator?: string;
	genres?: string[];
};

function toPodcastArcSeed(item: SeriesItem): PodcastArcSeed | null {
	const metadata = (item.metadata ?? {}) as Record<string, unknown>;
	const feedUrl =
		typeof metadata.feedUrl === "string" ? metadata.feedUrl : undefined;
	if (!feedUrl) return null;

	return {
		feedUrl,
		coverImageUrl: item.coverImageUrl ?? undefined,
		creator: item.creatorName ?? undefined,
		genres: Array.isArray(metadata.genres)
			? (metadata.genres as string[])
			: undefined,
	};
}

/**
 * The feed URL (plus cover/creator/genres) to seed a new arc's episode picker
 * with, taken from the first sibling item that has one. Every item in a
 * podcast series was itself created as an arc and carries the parent feed's
 * URL in its metadata, so this is never empty for a real podcast series —
 * null only guards a series with no items yet.
 */
export function findPodcastArcSeed(items: SeriesItem[]): PodcastArcSeed | null {
	for (const item of items) {
		const seed = toPodcastArcSeed(item);
		if (seed) return seed;
	}
	return null;
}
