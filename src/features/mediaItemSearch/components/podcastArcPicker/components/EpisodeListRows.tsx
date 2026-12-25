import { useState } from "react";
import type { PodcastEpisode } from "#/features/mediaItemSearch/api/itunes";
import { EpisodeRow } from "#/features/mediaItemSearch/components/podcastArcPicker/components/EpisodeRow";
import { ExistingArcSummaryRow } from "#/features/mediaItemSearch/components/podcastArcPicker/components/ExistingArcSummaryRow";
import { QueuedArcRow } from "#/features/mediaItemSearch/components/podcastArcPicker/components/QueuedArcRow";
import type { QueuedArc } from "#/features/mediaItemSearch/components/podcastArcPicker/PodcastArcPickerDialog";
import type { ExistingPodcastArc } from "#/features/mediaItemSearch/mediaItemSearch";

interface EpisodeListRowsProps {
	searchedEpisodes: PodcastEpisode[];
	arcByEpisodeGuid: Map<string, ExistingPodcastArc>;
	queuedArcByEpisodeGuid: Map<string, QueuedArc>;
	existingArcEpisodesByMediaItemId: Map<number, PodcastEpisode[]>;
	queuedArcEpisodesById: Map<string, PodcastEpisode[]>;
	selectedGuids: Set<string>;
	onEpisodeClick: (
		event: React.MouseEvent<HTMLButtonElement>,
		guid: string,
		index: number,
	) => void;
	formatDuration: (minutes: number | undefined) => string;
	onQueuedArcTitleChange: (id: string, title: string) => void;
	onRemoveQueuedArc: (id: string) => void;
	onRemoveEpisodeFromQueuedArc: (queueId: string, guid: string) => void;
}

function toggleInSet<T>(set: Set<T>, value: T): Set<T> {
	const next = new Set(set);
	if (next.has(value)) {
		next.delete(value);
	} else {
		next.add(value);
	}
	return next;
}

export function EpisodeListRows({
	searchedEpisodes,
	arcByEpisodeGuid,
	queuedArcByEpisodeGuid,
	existingArcEpisodesByMediaItemId,
	queuedArcEpisodesById,
	selectedGuids,
	onEpisodeClick,
	formatDuration,
	onQueuedArcTitleChange,
	onRemoveQueuedArc,
	onRemoveEpisodeFromQueuedArc,
}: EpisodeListRowsProps) {
	const [editingQueuedArcId, setEditingQueuedArcId] = useState<string | null>(
		null,
	);
	const [expandedExistingArcIds, setExpandedExistingArcIds] = useState<
		Set<number>
	>(new Set());
	const [collapsedQueuedArcIds, setCollapsedQueuedArcIds] = useState<
		Set<string>
	>(new Set());

	const renderedArcMediaItemIds = new Set<number>();
	const renderedQueuedArcIds = new Set<string>();

	return (
		<>
			{searchedEpisodes.map((episode, index) => {
				const claimingArc = arcByEpisodeGuid.get(episode.guid);
				const isClaimedByMultiEpisodeArc = Boolean(
					claimingArc && claimingArc.episodeTitles.length > 1,
				);
				const queuedArc = queuedArcByEpisodeGuid.get(episode.guid);

				if (isClaimedByMultiEpisodeArc && claimingArc) {
					if (renderedArcMediaItemIds.has(claimingArc.mediaItemId)) {
						return null;
					}
					renderedArcMediaItemIds.add(claimingArc.mediaItemId);

					return (
						<ExistingArcSummaryRow
							key={`arc-${claimingArc.mediaItemId}`}
							arc={claimingArc}
							episodes={
								existingArcEpisodesByMediaItemId.get(claimingArc.mediaItemId) ??
								[]
							}
							isExpanded={expandedExistingArcIds.has(claimingArc.mediaItemId)}
							onToggleExpanded={() =>
								setExpandedExistingArcIds((previous) =>
									toggleInSet(previous, claimingArc.mediaItemId),
								)
							}
							formatDuration={formatDuration}
						/>
					);
				}

				if (queuedArc) {
					if (renderedQueuedArcIds.has(queuedArc.id)) {
						return null;
					}
					renderedQueuedArcIds.add(queuedArc.id);

					const isMultiEpisode = queuedArc.episodeGuids.length > 1;

					return (
						<QueuedArcRow
							key={`queued-${queuedArc.id}`}
							arc={queuedArc}
							episodes={queuedArcEpisodesById.get(queuedArc.id) ?? []}
							isEditingTitle={editingQueuedArcId === queuedArc.id}
							onStartEditing={() => setEditingQueuedArcId(queuedArc.id)}
							onStopEditing={() => setEditingQueuedArcId(null)}
							onTitleChange={(title) =>
								onQueuedArcTitleChange(queuedArc.id, title)
							}
							isExpanded={
								isMultiEpisode && !collapsedQueuedArcIds.has(queuedArc.id)
							}
							onToggleExpanded={() =>
								setCollapsedQueuedArcIds((previous) =>
									toggleInSet(previous, queuedArc.id),
								)
							}
							onRemove={() => onRemoveQueuedArc(queuedArc.id)}
							onRemoveEpisode={(guid) =>
								onRemoveEpisodeFromQueuedArc(queuedArc.id, guid)
							}
							formatDuration={formatDuration}
						/>
					);
				}

				return (
					<EpisodeRow
						key={episode.guid}
						episode={episode}
						index={index}
						isSelected={selectedGuids.has(episode.guid)}
						isClaimed={Boolean(claimingArc)}
						onEpisodeClick={onEpisodeClick}
						formatDuration={formatDuration}
					/>
				);
			})}
		</>
	);
}
