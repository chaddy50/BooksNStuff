import type { PodcastEpisode } from "#/features/mediaItemSearch/api/itunes";

export function getEpisodeLabel(episode: PodcastEpisode): string {
	return episode.episodeNumber != null
		? `${episode.episodeNumber}. ${episode.title}`
		: episode.title;
}

export function getTotalDurationMinutes(episodes: PodcastEpisode[]): number {
	return episodes.reduce(
		(sum, episode) => sum + (episode.durationMinutes ?? 0),
		0,
	);
}

export function getEpisodeMetaCaption(
	episode: PodcastEpisode,
	formatDuration: (minutes: number | undefined) => string,
): string {
	return [
		episode.publishedAt ? new Date(episode.publishedAt).getFullYear() : null,
		formatDuration(episode.durationMinutes),
	]
		.filter(Boolean)
		.join(" · ");
}
