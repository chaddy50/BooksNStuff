import {
	ChevronDownIcon,
	ChevronRightIcon,
	PencilIcon,
	XIcon,
} from "lucide-react";
import { useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { Input } from "#/components/ui/input";
import type { PodcastEpisode } from "#/features/mediaItemSearch/api/itunes";
import { ExpandedEpisodeList } from "#/features/mediaItemSearch/components/podcastArcPicker/components/ExpandedEpisodeList";
import { getTotalDurationMinutes } from "#/features/mediaItemSearch/components/podcastArcPicker/components/episodeFormatting";
import type { QueuedArc } from "#/features/mediaItemSearch/components/podcastArcPicker/PodcastArcPickerDialog";

interface QueuedArcRowProps {
	arc: QueuedArc;
	episodes: PodcastEpisode[];
	isEditingTitle: boolean;
	onStartEditing: () => void;
	onStopEditing: () => void;
	onTitleChange: (title: string) => void;
	isExpanded: boolean;
	onToggleExpanded: () => void;
	onRemove: () => void;
	onRemoveEpisode: (guid: string) => void;
	formatDuration: (minutes: number | undefined) => string;
}

export function QueuedArcRow({
	arc,
	episodes,
	isEditingTitle,
	onStartEditing,
	onStopEditing,
	onTitleChange,
	isExpanded,
	onToggleExpanded,
	onRemove,
	onRemoveEpisode,
	formatDuration,
}: QueuedArcRowProps) {
	const { t } = useTranslation();
	const titleInputRef = useRef<HTMLInputElement>(null);
	const isMultiEpisode = arc.episodeGuids.length > 1;
	const totalDurationMinutes = getTotalDurationMinutes(episodes);

	useEffect(() => {
		if (isEditingTitle) {
			titleInputRef.current?.focus();
		}
	}, [isEditingTitle]);

	return (
		<div
			className={`w-full flex flex-col gap-1.5 rounded-md p-2 text-sm ${isExpanded ? "bg-muted/40" : ""}`}
		>
			<div className="flex items-start gap-2">
				{isMultiEpisode ? (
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
				) : (
					<span className="mt-0.5 size-4 shrink-0" />
				)}
				<div className="flex flex-col gap-1 min-w-0 flex-1">
					{isEditingTitle ? (
						<Input
							ref={titleInputRef}
							value={arc.title}
							onChange={(e) => onTitleChange(e.target.value)}
							onBlur={onStopEditing}
							onKeyDown={(e) => {
								if (e.key === "Enter") {
									onStopEditing();
								}
							}}
							className="h-7 text-sm"
						/>
					) : (
						<span className="flex items-center gap-1.5 min-w-0">
							<span
								className={`leading-snug truncate ${isExpanded ? "font-semibold" : "font-medium"}`}
							>
								{arc.title}
							</span>
							<span className="shrink-0 rounded bg-primary/15 text-primary text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5">
								{t("podcast.newArcBadge")}
							</span>
						</span>
					)}
					<span className="text-xs text-muted-foreground">
						{t("podcast.episodeCount", { count: arc.episodeGuids.length })}
						{totalDurationMinutes > 0 &&
							` · ${formatDuration(totalDurationMinutes)}`}
					</span>
				</div>
				{!isEditingTitle && (
					<button
						type="button"
						aria-label={t("podcast.renameQueuedArc")}
						onClick={onStartEditing}
						className="mt-0.5 shrink-0 text-muted-foreground hover:text-foreground"
					>
						<PencilIcon className="size-4" />
					</button>
				)}
				<button
					type="button"
					aria-label={t("podcast.removeFromQueue")}
					onClick={onRemove}
					className="mt-0.5 shrink-0 text-muted-foreground hover:text-foreground"
				>
					<XIcon className="size-4" />
				</button>
			</div>
			{isExpanded && (
				<>
					<div className="border-t -mx-2 my-1" />
					<ExpandedEpisodeList
						episodes={episodes}
						formatDuration={formatDuration}
						onRemoveEpisode={onRemoveEpisode}
					/>
				</>
			)}
		</div>
	);
}
