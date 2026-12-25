import { XIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { PodcastEpisode } from "#/features/mediaItemSearch/api/itunes";
import {
	getEpisodeLabel,
	getEpisodeMetaCaption,
} from "#/features/mediaItemSearch/components/podcastArcPicker/components/episodeFormatting";

interface ExpandedEpisodeListProps {
	episodes: PodcastEpisode[];
	formatDuration: (minutes: number | undefined) => string;
	onRemoveEpisode?: (guid: string) => void;
}

export function ExpandedEpisodeList({
	episodes,
	formatDuration,
	onRemoveEpisode,
}: ExpandedEpisodeListProps) {
	const { t } = useTranslation();

	return (
		<>
			{episodes.map((episode) => (
				<div key={episode.guid} className="flex items-start gap-2 pl-6">
					<div className="flex flex-col gap-0.5 min-w-0 flex-1">
						<span className="font-medium leading-snug truncate text-sm">
							{getEpisodeLabel(episode)}
						</span>
						<span className="text-xs text-muted-foreground">
							{getEpisodeMetaCaption(episode, formatDuration)}
						</span>
					</div>
					{onRemoveEpisode && (
						<button
							type="button"
							aria-label={t("podcast.removeFromQueue")}
							onClick={() => onRemoveEpisode(episode.guid)}
							className="mt-0.5 shrink-0 text-muted-foreground hover:text-foreground"
						>
							<XIcon className="size-4" />
						</button>
					)}
				</div>
			))}
		</>
	);
}
