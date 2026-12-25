import { useTranslation } from "react-i18next";
import type { PodcastEpisode } from "#/features/mediaItemSearch/api/itunes";
import {
	getEpisodeLabel,
	getEpisodeMetaCaption,
} from "#/features/mediaItemSearch/components/podcastArcPicker/components/episodeFormatting";

interface EpisodeRowProps {
	episode: PodcastEpisode;
	index: number;
	isSelected: boolean;
	isClaimed: boolean;
	onEpisodeClick: (
		event: React.MouseEvent<HTMLButtonElement>,
		guid: string,
		index: number,
	) => void;
	formatDuration: (minutes: number | undefined) => string;
}

export function EpisodeRow({
	episode,
	index,
	isSelected,
	isClaimed,
	onEpisodeClick,
	formatDuration,
}: EpisodeRowProps) {
	const { t } = useTranslation();

	return (
		<button
			type="button"
			data-episode-guid={episode.guid}
			disabled={isClaimed}
			onClick={(event) => onEpisodeClick(event, episode.guid, index)}
			className={`w-full flex items-start gap-2 p-2 rounded text-left text-sm transition-colors ${
				isClaimed
					? ""
					: `hover:bg-muted/50 ${isSelected ? "bg-accent text-accent-foreground" : ""}`
			}`}
		>
			{isClaimed ? (
				<span className="mt-0.5 size-4 shrink-0" />
			) : (
				<span className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded border border-current">
					{isSelected && (
						<svg
							aria-hidden="true"
							xmlns="http://www.w3.org/2000/svg"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							strokeWidth="3"
							strokeLinecap="round"
							strokeLinejoin="round"
							className="size-3"
						>
							<polyline points="20 6 9 17 4 12" />
						</svg>
					)}
				</span>
			)}
			<span className="flex flex-col gap-0.5 min-w-0 flex-1">
				<span className="grid grid-cols-[1fr_auto] items-center gap-x-1.5 min-w-0">
					<span className="font-medium leading-snug truncate">
						{getEpisodeLabel(episode)}
					</span>
					{isClaimed && (
						<span className="shrink-0 rounded bg-muted-foreground/15 text-muted-foreground text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5">
							{t("podcast.alreadyInLibrary")}
						</span>
					)}
				</span>
				<span className="text-xs text-muted-foreground">
					{getEpisodeMetaCaption(episode, formatDuration)}
				</span>
			</span>
		</button>
	);
}
