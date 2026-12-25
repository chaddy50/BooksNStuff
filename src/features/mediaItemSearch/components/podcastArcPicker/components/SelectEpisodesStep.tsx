import type { RefObject } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import type { PodcastEpisode } from "#/features/mediaItemSearch/api/itunes";
import { EpisodeListRows } from "#/features/mediaItemSearch/components/podcastArcPicker/components/EpisodeListRows";
import { SubscriberFeedHint } from "#/features/mediaItemSearch/components/podcastArcPicker/components/SubscriberFeedHint";
import type { QueuedArc } from "#/features/mediaItemSearch/components/podcastArcPicker/PodcastArcPickerDialog";
import type { ExistingPodcastArc } from "#/features/mediaItemSearch/mediaItemSearch";

interface SelectEpisodesStepProps {
	isEditMode: boolean;
	isLoadingEpisodes: boolean;
	loadError: string | null;
	hasNoEpisodes: boolean;
	isSubscriberFeedExpanded: boolean;
	onToggleSubscriberFeedExpanded: () => void;
	subscriberFeedUrl: string;
	onSubscriberFeedUrlChange: (value: string) => void;
	onLoadSubscriberFeed: () => void;
	availableEpisodes: PodcastEpisode[];
	episodeSearchQuery: string;
	onEpisodeSearchQueryChange: (value: string) => void;
	displayedEpisodesCount: number;
	searchedEpisodes: PodcastEpisode[];
	arcByEpisodeGuid: Map<string, ExistingPodcastArc>;
	queuedArcByEpisodeGuid: Map<string, QueuedArc>;
	onQueuedArcTitleChange: (id: string, title: string) => void;
	onRemoveQueuedArc: (id: string) => void;
	existingArcEpisodesByMediaItemId: Map<number, PodcastEpisode[]>;
	queuedArcEpisodesById: Map<string, PodcastEpisode[]>;
	onRemoveEpisodeFromQueuedArc: (queueId: string, guid: string) => void;
	listRef: RefObject<HTMLDivElement | null>;
	selectedGuids: Set<string>;
	onEpisodeClick: (
		event: React.MouseEvent<HTMLButtonElement>,
		guid: string,
		index: number,
	) => void;
	formatDuration: (minutes: number | undefined) => string;
	onAddAllRemaining: () => void;
	onQueueSelected: () => void;
	onQueueSelectedIndividually: () => void;
	isMobile: boolean;
}

export function SelectEpisodesStep({
	isEditMode,
	isLoadingEpisodes,
	loadError,
	hasNoEpisodes,
	isSubscriberFeedExpanded,
	onToggleSubscriberFeedExpanded,
	subscriberFeedUrl,
	onSubscriberFeedUrlChange,
	onLoadSubscriberFeed,
	availableEpisodes,
	episodeSearchQuery,
	onEpisodeSearchQueryChange,
	displayedEpisodesCount,
	searchedEpisodes,
	arcByEpisodeGuid,
	queuedArcByEpisodeGuid,
	onQueuedArcTitleChange,
	onRemoveQueuedArc,
	existingArcEpisodesByMediaItemId,
	queuedArcEpisodesById,
	onRemoveEpisodeFromQueuedArc,
	listRef,
	selectedGuids,
	onEpisodeClick,
	formatDuration,
	onAddAllRemaining,
	onQueueSelected,
	onQueueSelectedIndividually,
	isMobile,
}: SelectEpisodesStepProps) {
	const { t } = useTranslation();

	return (
		<div className={`flex flex-col gap-2 ${isMobile ? "flex-1 min-h-0" : ""}`}>
			{isLoadingEpisodes && (
				<p className="text-sm text-muted-foreground">
					{t("podcast.loadingEpisodes")}
				</p>
			)}

			{loadError && <p className="text-sm text-destructive">{loadError}</p>}

			{!isLoadingEpisodes && hasNoEpisodes && (
				<>
					{!loadError && (
						<p className="text-sm text-muted-foreground">
							{t("podcast.noEpisodes")}
						</p>
					)}
					<SubscriberFeedHint
						isSubscriberFeedExpanded={isSubscriberFeedExpanded}
						onToggleSubscriberFeedExpanded={onToggleSubscriberFeedExpanded}
						subscriberFeedUrl={subscriberFeedUrl}
						onSubscriberFeedUrlChange={onSubscriberFeedUrlChange}
						onLoadSubscriberFeed={onLoadSubscriberFeed}
						isLoadingEpisodes={isLoadingEpisodes}
					/>
				</>
			)}

			{!isEditMode && availableEpisodes.length > 0 && (
				<Button
					type="button"
					size="sm"
					variant="outline"
					onClick={onAddAllRemaining}
				>
					{t("podcast.addAllRemaining", {
						count: availableEpisodes.length,
					})}
				</Button>
			)}

			{displayedEpisodesCount > 0 && (
				<>
					<Input
						value={episodeSearchQuery}
						onChange={(e) => onEpisodeSearchQueryChange(e.target.value)}
						placeholder={t("podcast.searchEpisodesPlaceholder")}
					/>
					{searchedEpisodes.length === 0 && (
						<p className="text-sm text-muted-foreground">
							{t("podcast.noMatchingEpisodes")}
						</p>
					)}
				</>
			)}

			{searchedEpisodes.length > 0 && (
				<div
					ref={listRef}
					className={`flex flex-col gap-1 overflow-y-auto border rounded-md p-1 ${
						isMobile ? "flex-1 min-h-0" : "max-h-[28rem]"
					}`}
				>
					<EpisodeListRows
						searchedEpisodes={searchedEpisodes}
						arcByEpisodeGuid={arcByEpisodeGuid}
						queuedArcByEpisodeGuid={queuedArcByEpisodeGuid}
						existingArcEpisodesByMediaItemId={existingArcEpisodesByMediaItemId}
						queuedArcEpisodesById={queuedArcEpisodesById}
						selectedGuids={selectedGuids}
						onEpisodeClick={onEpisodeClick}
						formatDuration={formatDuration}
						onQueuedArcTitleChange={onQueuedArcTitleChange}
						onRemoveQueuedArc={onRemoveQueuedArc}
						onRemoveEpisodeFromQueuedArc={onRemoveEpisodeFromQueuedArc}
					/>
				</div>
			)}

			{!isEditMode &&
				selectedGuids.size > 0 &&
				(selectedGuids.size === 1 ? (
					<Button
						type="button"
						size="sm"
						variant="outline"
						onClick={onQueueSelected}
					>
						{t("podcast.addSelectedAsArc")}
					</Button>
				) : (
					<div className="flex flex-col gap-2">
						<Button
							type="button"
							size="sm"
							variant="outline"
							onClick={onQueueSelected}
							className="w-full"
						>
							{t("podcast.groupSelectedIntoArc", {
								count: selectedGuids.size,
							})}
						</Button>
						<Button
							type="button"
							size="sm"
							variant="outline"
							onClick={onQueueSelectedIndividually}
							className="w-full"
						>
							{t("podcast.addSelectedAsIndividualArcs", {
								count: selectedGuids.size,
							})}
						</Button>
					</div>
				))}
		</div>
	);
}
