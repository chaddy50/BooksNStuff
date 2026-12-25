import { ChevronDownIcon, ChevronRightIcon } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { PodcastEpisode } from "#/features/mediaItemSearch/api/itunes";
import { ExpandedEpisodeList } from "#/features/mediaItemSearch/components/podcastArcPicker/components/ExpandedEpisodeList";
import { getTotalDurationMinutes } from "#/features/mediaItemSearch/components/podcastArcPicker/components/episodeFormatting";
import type { ExistingPodcastArc } from "#/features/mediaItemSearch/mediaItemSearch";

interface ExistingArcSummaryRowProps {
	arc: ExistingPodcastArc;
	episodes: PodcastEpisode[];
	isExpanded: boolean;
	onToggleExpanded: () => void;
	formatDuration: (minutes: number | undefined) => string;
}

export function ExistingArcSummaryRow({
	arc,
	episodes,
	isExpanded,
	onToggleExpanded,
	formatDuration,
}: ExistingArcSummaryRowProps) {
	const { t } = useTranslation();
	const totalDurationMinutes = getTotalDurationMinutes(episodes);

	return (
		<div
			className={`w-full flex flex-col gap-1.5 rounded-md p-2 text-sm ${isExpanded ? "bg-muted/40" : ""}`}
		>
			<div className="flex items-start gap-2">
				<button
					type="button"
					aria-label={
						isExpanded ? t("podcast.hideEpisodes") : t("podcast.showEpisodes")
					}
					onClick={onToggleExpanded}
					className="mt-0.5 shrink-0 text-muted-foreground"
				>
					{isExpanded ? (
						<ChevronDownIcon className="size-4" />
					) : (
						<ChevronRightIcon className="size-4" />
					)}
				</button>
				<div className="grid grid-cols-[1fr_auto] items-center gap-x-1.5 gap-y-0.5 min-w-0 flex-1">
					<span
						className={`min-w-0 leading-snug truncate ${isExpanded ? "font-semibold" : "font-medium"}`}
					>
						{arc.arcTitle}
					</span>
					<span className="shrink-0 rounded bg-muted-foreground/15 text-muted-foreground text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5">
						{t("podcast.alreadyInLibrary")}
					</span>
					<span className="col-span-2 text-xs text-muted-foreground">
						{t("podcast.episodeCount", { count: arc.episodeTitles.length })}
						{totalDurationMinutes > 0 &&
							` · ${formatDuration(totalDurationMinutes)}`}
					</span>
				</div>
			</div>
			{isExpanded && (
				<>
					<div className="border-t -mx-2 my-1" />
					<ExpandedEpisodeList
						episodes={episodes}
						formatDuration={formatDuration}
					/>
				</>
			)}
		</div>
	);
}
