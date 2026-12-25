import {
	ChevronDownIcon,
	ChevronRightIcon,
	PencilIcon,
	XIcon,
} from "lucide-react";
import type { RefObject } from "react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import type { PodcastEpisode } from "#/features/mediaItemSearch/api/itunes";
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

function getEpisodeLabel(episode: PodcastEpisode): string {
	return episode.episodeNumber != null
		? `${episode.episodeNumber}. ${episode.title}`
		: episode.title;
}

function getTotalDurationMinutes(episodes: PodcastEpisode[]): number {
	return episodes.reduce(
		(sum, episode) => sum + (episode.durationMinutes ?? 0),
		0,
	);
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
	const [editingQueuedArcId, setEditingQueuedArcId] = useState<string | null>(
		null,
	);
	const [expandedExistingArcIds, setExpandedExistingArcIds] = useState<
		Set<number>
	>(new Set());
	const [collapsedQueuedArcIds, setCollapsedQueuedArcIds] = useState<
		Set<string>
	>(new Set());

	function toggleExistingArcExpanded(mediaItemId: number) {
		setExpandedExistingArcIds((previous) => {
			const next = new Set(previous);
			if (next.has(mediaItemId)) {
				next.delete(mediaItemId);
			} else {
				next.add(mediaItemId);
			}
			return next;
		});
	}

	function toggleQueuedArcExpanded(id: string) {
		setCollapsedQueuedArcIds((previous) => {
			const next = new Set(previous);
			if (next.has(id)) {
				next.delete(id);
			} else {
				next.add(id);
			}
			return next;
		});
	}

	function getEpisodeMetaCaption(episode: PodcastEpisode): string {
		return [
			episode.publishedAt ? new Date(episode.publishedAt).getFullYear() : null,
			formatDuration(episode.durationMinutes),
		]
			.filter(Boolean)
			.join(" · ");
	}

	function renderExpandedEpisodes(
		arcEpisodes: PodcastEpisode[],
		onRemoveEpisode?: (guid: string) => void,
	) {
		return arcEpisodes.map((arcEpisode) => (
			<div key={arcEpisode.guid} className="flex items-start gap-2 pl-6">
				<div className="flex flex-col gap-0.5 min-w-0 flex-1">
					<span className="font-medium leading-snug truncate text-sm">
						{getEpisodeLabel(arcEpisode)}
					</span>
					<span className="text-xs text-muted-foreground">
						{getEpisodeMetaCaption(arcEpisode)}
					</span>
				</div>
				{onRemoveEpisode && (
					<button
						type="button"
						aria-label={t("podcast.removeFromQueue")}
						onClick={() => onRemoveEpisode(arcEpisode.guid)}
						className="mt-0.5 shrink-0 text-muted-foreground hover:text-foreground"
					>
						<XIcon className="size-4" />
					</button>
				)}
			</div>
		));
	}

	return (
		<div className={`flex flex-col gap-2 ${isMobile ? "flex-1 min-h-0" : ""}`}>
			{isLoadingEpisodes && (
				<p className="text-sm text-muted-foreground">
					{t("podcast.loadingEpisodes")}
				</p>
			)}

			{loadError && <p className="text-sm text-destructive">{loadError}</p>}

			{!isLoadingEpisodes && !loadError && hasNoEpisodes && (
				<p className="text-sm text-muted-foreground">
					{t("podcast.noEpisodes")}
				</p>
			)}

			{!isLoadingEpisodes && hasNoEpisodes && (
				<div className="flex flex-col gap-1.5">
					{!isSubscriberFeedExpanded && (
						<p className="text-xs text-amber-600 dark:text-amber-400">
							{t("podcast.fewEpisodesHint")}
						</p>
					)}
					<button
						type="button"
						onClick={onToggleSubscriberFeedExpanded}
						className="text-xs underline text-left w-fit text-amber-600 dark:text-amber-400 font-medium"
					>
						{isSubscriberFeedExpanded
							? t("podcast.hideSubscriberFeed")
							: t("podcast.useSubscriberFeed")}
					</button>
					{isSubscriberFeedExpanded && (
						<div className="flex gap-2">
							<Input
								value={subscriberFeedUrl}
								onChange={(e) => onSubscriberFeedUrlChange(e.target.value)}
								onKeyDown={(e) => {
									if (e.key === "Enter") {
										onLoadSubscriberFeed();
									}
								}}
								placeholder={t("podcast.subscriberFeedPlaceholder")}
							/>
							<Button
								type="button"
								size="sm"
								variant="outline"
								onClick={onLoadSubscriberFeed}
								disabled={!subscriberFeedUrl.trim() || isLoadingEpisodes}
							>
								{t("podcast.loadEpisodes")}
							</Button>
						</div>
					)}
				</div>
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
				<Input
					value={episodeSearchQuery}
					onChange={(e) => onEpisodeSearchQueryChange(e.target.value)}
					placeholder={t("podcast.searchEpisodesPlaceholder")}
				/>
			)}

			{displayedEpisodesCount > 0 && searchedEpisodes.length === 0 && (
				<p className="text-sm text-muted-foreground">
					{t("podcast.noMatchingEpisodes")}
				</p>
			)}

			{searchedEpisodes.length > 0 && (
				<div
					ref={listRef}
					className={`flex flex-col gap-1 overflow-y-auto border rounded-md p-1 ${
						isMobile ? "flex-1 min-h-0" : "max-h-[28rem]"
					}`}
				>
					{(() => {
						const renderedArcMediaItemIds = new Set<number>();
						const renderedQueuedArcIds = new Set<string>();

						return searchedEpisodes.map((episode, index) => {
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

								const isExpanded = expandedExistingArcIds.has(
									claimingArc.mediaItemId,
								);
								const totalDurationMinutes = getTotalDurationMinutes(
									existingArcEpisodesByMediaItemId.get(
										claimingArc.mediaItemId,
									) ?? [],
								);

								return (
									<div
										key={`arc-${claimingArc.mediaItemId}`}
										className={`w-full flex flex-col gap-1.5 rounded-md p-2 text-sm ${isExpanded ? "bg-muted/40" : ""}`}
									>
										<div className="flex items-start gap-2">
											<button
												type="button"
												aria-label={
													isExpanded
														? t("podcast.hideEpisodes")
														: t("podcast.showEpisodes")
												}
												onClick={() =>
													toggleExistingArcExpanded(claimingArc.mediaItemId)
												}
												className="mt-0.5 shrink-0 text-muted-foreground"
											>
												{isExpanded ? (
													<ChevronDownIcon className="size-4" />
												) : (
													<ChevronRightIcon className="size-4" />
												)}
											</button>
											<span className="flex flex-col gap-0.5 min-w-0 flex-1">
												<span className="flex items-center gap-1.5 min-w-0">
													<span
														className={`leading-snug truncate ${isExpanded ? "font-semibold" : "font-medium"}`}
													>
														{claimingArc.arcTitle}
													</span>
													<span className="shrink-0 rounded bg-muted-foreground/15 text-muted-foreground text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5">
														{t("podcast.alreadyInLibrary")}
													</span>
												</span>
												<span className="text-xs text-muted-foreground">
													{t("podcast.episodeCount", {
														count: claimingArc.episodeTitles.length,
													})}
													{totalDurationMinutes > 0 &&
														` · ${formatDuration(totalDurationMinutes)}`}
												</span>
											</span>
										</div>
										{isExpanded && (
											<>
												<div className="border-t -mx-2 my-1" />
												{renderExpandedEpisodes(
													existingArcEpisodesByMediaItemId.get(
														claimingArc.mediaItemId,
													) ?? [],
												)}
											</>
										)}
									</div>
								);
							}

							if (queuedArc) {
								if (renderedQueuedArcIds.has(queuedArc.id)) {
									return null;
								}
								renderedQueuedArcIds.add(queuedArc.id);

								const isEditingTitle = editingQueuedArcId === queuedArc.id;
								const isMultiEpisode = queuedArc.episodeGuids.length > 1;
								const isExpanded =
									isMultiEpisode && !collapsedQueuedArcIds.has(queuedArc.id);
								const totalDurationMinutes = getTotalDurationMinutes(
									queuedArcEpisodesById.get(queuedArc.id) ?? [],
								);

								return (
									<div
										key={`queued-${queuedArc.id}`}
										className={`w-full flex flex-col gap-1.5 rounded-md p-2 text-sm ${isExpanded ? "bg-muted/40" : ""}`}
									>
										<div className="flex items-start gap-2">
											{isMultiEpisode ? (
												<button
													type="button"
													aria-label={
														isExpanded
															? t("podcast.hideEpisodes")
															: t("podcast.showEpisodes")
													}
													onClick={() => toggleQueuedArcExpanded(queuedArc.id)}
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
														autoFocus
														value={queuedArc.title}
														onChange={(e) =>
															onQueuedArcTitleChange(
																queuedArc.id,
																e.target.value,
															)
														}
														onBlur={() => setEditingQueuedArcId(null)}
														onKeyDown={(e) => {
															if (e.key === "Enter") {
																setEditingQueuedArcId(null);
															}
														}}
														className="h-7 text-sm"
													/>
												) : (
													<span className="flex items-center gap-1.5 min-w-0">
														<span
															className={`leading-snug truncate ${isExpanded ? "font-semibold" : "font-medium"}`}
														>
															{queuedArc.title}
														</span>
														<span className="shrink-0 rounded bg-primary/15 text-primary text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5">
															{t("podcast.newArcBadge")}
														</span>
													</span>
												)}
												<span className="text-xs text-muted-foreground">
													{t("podcast.episodeCount", {
														count: queuedArc.episodeGuids.length,
													})}
													{totalDurationMinutes > 0 &&
														` · ${formatDuration(totalDurationMinutes)}`}
												</span>
											</div>
											{!isEditingTitle && (
												<button
													type="button"
													aria-label={t("podcast.renameQueuedArc")}
													onClick={() => setEditingQueuedArcId(queuedArc.id)}
													className="mt-0.5 shrink-0 text-muted-foreground hover:text-foreground"
												>
													<PencilIcon className="size-4" />
												</button>
											)}
											<button
												type="button"
												aria-label={t("podcast.removeFromQueue")}
												onClick={() => onRemoveQueuedArc(queuedArc.id)}
												className="mt-0.5 shrink-0 text-muted-foreground hover:text-foreground"
											>
												<XIcon className="size-4" />
											</button>
										</div>
										{isExpanded && (
											<>
												<div className="border-t -mx-2 my-1" />
												{renderExpandedEpisodes(
													queuedArcEpisodesById.get(queuedArc.id) ?? [],
													(guid) =>
														onRemoveEpisodeFromQueuedArc(queuedArc.id, guid),
												)}
											</>
										)}
									</div>
								);
							}

							const isSelected = selectedGuids.has(episode.guid);
							const isClaimed = Boolean(claimingArc);

							return (
								<button
									key={episode.guid}
									type="button"
									data-episode-guid={episode.guid}
									disabled={isClaimed}
									onClick={(event) =>
										onEpisodeClick(event, episode.guid, index)
									}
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
									<span className="flex flex-col gap-0.5 min-w-0">
										<span className="flex items-center gap-1.5 min-w-0">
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
											{getEpisodeMetaCaption(episode)}
										</span>
									</span>
								</button>
							);
						});
					})()}
				</div>
			)}

			{!isEditMode && selectedGuids.size === 1 && (
				<Button
					type="button"
					size="sm"
					variant="outline"
					onClick={onQueueSelected}
				>
					{t("podcast.addSelectedAsArc")}
				</Button>
			)}

			{!isEditMode && selectedGuids.size >= 2 && (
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
			)}
		</div>
	);
}
