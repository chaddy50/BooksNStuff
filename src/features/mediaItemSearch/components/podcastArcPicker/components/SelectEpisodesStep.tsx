import type { RefObject } from "react";
import { useTranslation } from "react-i18next";
import { Input } from "#/components/ui/input";
import type { PodcastEpisode } from "#/features/mediaItemSearch/api/itunes";
import { EpisodeListRows } from "#/features/mediaItemSearch/components/podcastArcPicker/components/EpisodeListRows";
import { EpisodeLoadStatus } from "#/features/mediaItemSearch/components/podcastArcPicker/components/EpisodeLoadStatus";
import { QueueActionButtons } from "#/features/mediaItemSearch/components/podcastArcPicker/components/QueueActionButtons";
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
}: SelectEpisodesStepProps) {
	const { t } = useTranslation();

	return (
		<div className="flex flex-col gap-2 flex-1 min-h-0">
			<EpisodeLoadStatus
				isLoadingEpisodes={isLoadingEpisodes}
				loadError={loadError}
				hasNoEpisodes={hasNoEpisodes}
				isSubscriberFeedExpanded={isSubscriberFeedExpanded}
				onToggleSubscriberFeedExpanded={onToggleSubscriberFeedExpanded}
				subscriberFeedUrl={subscriberFeedUrl}
				onSubscriberFeedUrlChange={onSubscriberFeedUrlChange}
				onLoadSubscriberFeed={onLoadSubscriberFeed}
			/>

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
					className="flex flex-col gap-1 overflow-y-auto border rounded-md p-1 flex-1 min-h-0"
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

			{!isEditMode && (
				<QueueActionButtons
					availableEpisodesCount={availableEpisodes.length}
					selectedCount={selectedGuids.size}
					onAddAllRemaining={onAddAllRemaining}
					onQueueSelected={onQueueSelected}
					onQueueSelectedIndividually={onQueueSelectedIndividually}
				/>
			)}
		</div>
	);
}
