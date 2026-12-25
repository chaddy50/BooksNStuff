import { useNavigate } from "@tanstack/react-router";
import type { TFunction } from "i18next";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useIsMobile } from "#/components/hooks/useIsMobile";
import { useToast } from "#/components/hooks/useToast";
import { SaveAndCancelButtons } from "#/components/SaveAndCancelButtons";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "#/components/ui/dialog";
import { Input } from "#/components/ui/input";
import type { PodcastEpisode } from "#/features/mediaItemSearch/api/itunes";
import type { ExternalSearchResult } from "#/features/mediaItemSearch/api/types";
import { MobileArcPickerActivity } from "#/features/mediaItemSearch/components/podcastArcPicker/components/MobileArcPickerActivity";
import { SelectEpisodesStep } from "#/features/mediaItemSearch/components/podcastArcPicker/components/SelectEpisodesStep";
import {
	addPodcastArcs,
	type ExistingPodcastArc,
	fetchEpisodesForFeed,
	getExistingPodcastArcs,
} from "#/features/mediaItemSearch/mediaItemSearch";
import { FormField } from "#/features/screens/mediaItemDetails/components/metadata/components/editMetadata/FormField";

type AddMode = {
	mode: "add";
	podcast: ExternalSearchResult;
	onArcsCreated?: () => void;
};

type EditMode = {
	mode: "edit";
	mediaItemId: number;
	currentArcTitle: string;
	feedUrl: string;
	currentEpisodeGuids: string[];
	podcastTitle: string;
	podcastCoverImageUrl?: string;
	creator?: string;
	genres?: string[];
	onArcUpdated?: (
		arcTitle: string,
		updatedMetadata: Record<string, unknown>,
	) => void;
};

type PodcastArcPickerDialogProps = (AddMode | EditMode) & {
	isOpen: boolean;
	onClose: () => void;
};

export type QueuedArc = {
	id: string;
	title: string;
	episodeGuids: string[];
};

function buildEpisodeArcMap(
	existingArcs: ExistingPodcastArc[],
): Map<string, ExistingPodcastArc> {
	const map = new Map<string, ExistingPodcastArc>();
	for (const arc of existingArcs) {
		for (const number of arc.episodeNumbers) map.set(`number:${number}`, arc);
		for (const title of arc.episodeTitles) {
			map.set(`title:${title.trim().toLowerCase()}`, arc);
		}
	}
	return map;
}

function findClaimingArc(
	episode: PodcastEpisode,
	episodeArcMap: Map<string, ExistingPodcastArc>,
): ExistingPodcastArc | undefined {
	if (episode.episodeNumber != null) {
		return episodeArcMap.get(`number:${episode.episodeNumber}`);
	}
	return episodeArcMap.get(`title:${episode.title.trim().toLowerCase()}`);
}

function compareEpisodesAscending(
	episodeA: PodcastEpisode,
	episodeB: PodcastEpisode,
): number {
	if (episodeA.episodeNumber != null && episodeB.episodeNumber != null) {
		return episodeA.episodeNumber - episodeB.episodeNumber;
	}
	const publishedAtA = episodeA.publishedAt
		? new Date(episodeA.publishedAt).getTime()
		: 0;
	const publishedAtB = episodeB.publishedAt
		? new Date(episodeB.publishedAt).getTime()
		: 0;
	return publishedAtA - publishedAtB;
}

export function getSortedQueuedEpisodes(
	queuedArc: QueuedArc,
	episodes: PodcastEpisode[],
): PodcastEpisode[] {
	const queuedEpisodes = episodes.filter((episode) =>
		queuedArc.episodeGuids.includes(episode.guid),
	);
	return queuedEpisodes.sort(
		(episodeA, episodeB) =>
			(episodeA.episodeNumber ?? 0) - (episodeB.episodeNumber ?? 0),
	);
}

function getModeDerivedFields(props: PodcastArcPickerDialogProps) {
	if (props.mode === "edit") {
		return {
			feedUrl: props.feedUrl as string | undefined,
			podcastTitle: props.podcastTitle,
			currentArcTitle: props.currentArcTitle as string | undefined,
			currentEpisodeGuids: props.currentEpisodeGuids as string[] | undefined,
		};
	}
	return {
		feedUrl: props.podcast.metadata?.feedUrl as string | undefined,
		podcastTitle: props.podcast.title,
		currentArcTitle: undefined as string | undefined,
		currentEpisodeGuids: undefined as string[] | undefined,
	};
}

interface DerivedEpisodeData {
	queuedArcByEpisodeGuid: Map<string, QueuedArc>;
	arcByEpisodeGuid: Map<string, ExistingPodcastArc>;
	availableEpisodes: PodcastEpisode[];
	existingArcEpisodesByMediaItemId: Map<number, PodcastEpisode[]>;
	queuedArcEpisodesById: Map<string, PodcastEpisode[]>;
	searchedEpisodes: PodcastEpisode[];
}

function buildDerivedEpisodeData(
	episodes: PodcastEpisode[],
	existingArcs: ExistingPodcastArc[],
	queue: QueuedArc[],
	episodeSearchQuery: string,
): DerivedEpisodeData {
	const episodeArcMap = buildEpisodeArcMap(existingArcs);
	const queuedArcByEpisodeGuid = new Map<string, QueuedArc>();
	for (const item of queue) {
		for (const guid of item.episodeGuids) {
			queuedArcByEpisodeGuid.set(guid, item);
		}
	}
	const notYetQueuedEpisodes = episodes.filter(
		(episode) => !queuedArcByEpisodeGuid.has(episode.guid),
	);
	const arcByEpisodeGuid = new Map<string, ExistingPodcastArc>();
	for (const episode of notYetQueuedEpisodes) {
		const arc = findClaimingArc(episode, episodeArcMap);
		if (arc) arcByEpisodeGuid.set(episode.guid, arc);
	}
	const availableEpisodes = notYetQueuedEpisodes.filter(
		(episode) => !arcByEpisodeGuid.has(episode.guid),
	);
	const existingArcEpisodesByMediaItemId = new Map<number, PodcastEpisode[]>();
	for (const episode of episodes) {
		const arc = arcByEpisodeGuid.get(episode.guid);
		if (!arc) continue;
		const arcEpisodes =
			existingArcEpisodesByMediaItemId.get(arc.mediaItemId) ?? [];
		arcEpisodes.push(episode);
		existingArcEpisodesByMediaItemId.set(arc.mediaItemId, arcEpisodes);
	}
	const queuedArcEpisodesById = new Map<string, PodcastEpisode[]>();
	for (const episode of episodes) {
		const queuedArc = queuedArcByEpisodeGuid.get(episode.guid);
		if (!queuedArc) continue;
		const arcEpisodes = queuedArcEpisodesById.get(queuedArc.id) ?? [];
		arcEpisodes.push(episode);
		queuedArcEpisodesById.set(queuedArc.id, arcEpisodes);
	}
	const trimmedSearchQuery = episodeSearchQuery.trim().toLowerCase();
	const searchedEpisodes = trimmedSearchQuery
		? episodes.filter((episode) =>
				episode.title.toLowerCase().includes(trimmedSearchQuery),
			)
		: episodes;

	return {
		queuedArcByEpisodeGuid,
		arcByEpisodeGuid,
		availableEpisodes,
		existingArcEpisodesByMediaItemId,
		queuedArcEpisodesById,
		searchedEpisodes,
	};
}

function shouldSkipScrollToSelected(
	isEditMode: boolean,
	searchedEpisodes: PodcastEpisode[],
	selectedGuids: Set<string>,
	hasScrolled: boolean,
	hasListElement: boolean,
): boolean {
	return (
		!isEditMode ||
		searchedEpisodes.length === 0 ||
		selectedGuids.size === 0 ||
		hasScrolled ||
		!hasListElement
	);
}

interface SaveAction {
	handleSave: () => void;
	isSaveDisabled: boolean;
	saveLabel: string;
}

function resolveSaveAction(
	isEditMode: boolean,
	isSubmitting: boolean,
	queueLength: number,
	isEditSubmitDisabled: boolean,
	isCreateArcsDisabled: boolean,
	handleEditSubmit: () => void,
	handleBatchSubmit: () => void,
	t: TFunction,
): SaveAction {
	if (isSubmitting) {
		return {
			handleSave: isEditMode ? handleEditSubmit : handleBatchSubmit,
			isSaveDisabled: isEditMode ? isEditSubmitDisabled : isCreateArcsDisabled,
			saveLabel: t("search.adding"),
		};
	}
	if (isEditMode) {
		return {
			handleSave: handleEditSubmit,
			isSaveDisabled: isEditSubmitDisabled,
			saveLabel: t("mediaItemDetails.save"),
		};
	}
	return {
		handleSave: handleBatchSubmit,
		isSaveDisabled: isCreateArcsDisabled,
		saveLabel: t("podcast.createArcsButton", { count: queueLength }),
	};
}

export function PodcastArcPickerDialog(props: PodcastArcPickerDialogProps) {
	const { isOpen, onClose } = props;
	const { t } = useTranslation();
	const navigate = useNavigate();
	const { toast } = useToast();
	const isMobile = useIsMobile();

	const isEditMode = props.mode === "edit";
	const { feedUrl, podcastTitle, currentArcTitle, currentEpisodeGuids } =
		getModeDerivedFields(props);

	const [episodes, setEpisodes] = useState<PodcastEpisode[]>([]);
	const [isLoadingEpisodes, setIsLoadingEpisodes] = useState(false);
	const [loadError, setLoadError] = useState<string | null>(null);

	const [selectedGuids, setSelectedGuids] = useState<Set<string>>(new Set());
	const [arcTitle, setArcTitle] = useState("");
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [episodeSearchQuery, setEpisodeSearchQuery] = useState("");

	const [isSubscriberFeedExpanded, setIsSubscriberFeedExpanded] =
		useState(false);
	const [subscriberFeedUrl, setSubscriberFeedUrl] = useState("");

	const [existingArcs, setExistingArcs] = useState<ExistingPodcastArc[]>([]);
	const [queue, setQueue] = useState<QueuedArc[]>([]);

	// Anchor index for shift-click range selection — stored in a ref to avoid re-renders
	const anchorIndexRef = useRef<number | null>(null);
	const listRef = useRef<HTMLDivElement>(null);
	const hasScrolledRef = useRef(false);

	useEffect(() => {
		if (!isOpen || !feedUrl) return;

		setEpisodes([]);
		setSelectedGuids(new Set());
		setArcTitle(currentArcTitle ?? "");
		setLoadError(null);
		setIsSubscriberFeedExpanded(false);
		setSubscriberFeedUrl("");
		setExistingArcs([]);
		setQueue([]);
		setEpisodeSearchQuery("");
		anchorIndexRef.current = null;
		hasScrolledRef.current = false;

		setIsLoadingEpisodes(true);
		fetchEpisodesForFeed({ data: { feedUrl } })
			.then((fetchedEpisodes) => {
				setEpisodes([...fetchedEpisodes].sort(compareEpisodesAscending));
				if (currentEpisodeGuids && currentEpisodeGuids.length > 0) {
					setSelectedGuids(new Set(currentEpisodeGuids));
				}
			})
			.catch(() => setLoadError(t("podcast.episodeLoadError")))
			.finally(() => setIsLoadingEpisodes(false));

		if (!isEditMode) {
			getExistingPodcastArcs({ data: { podcastTitle } }).then(setExistingArcs);
		}
	}, [
		isOpen,
		feedUrl,
		currentArcTitle,
		currentEpisodeGuids,
		isEditMode,
		podcastTitle,
		t,
	]);

	const {
		queuedArcByEpisodeGuid,
		arcByEpisodeGuid,
		availableEpisodes,
		existingArcEpisodesByMediaItemId,
		queuedArcEpisodesById,
		searchedEpisodes,
	} = buildDerivedEpisodeData(
		episodes,
		existingArcs,
		queue,
		episodeSearchQuery,
	);

	// Scroll to first selected episode after episodes load
	useEffect(() => {
		if (
			shouldSkipScrollToSelected(
				isEditMode,
				searchedEpisodes,
				selectedGuids,
				hasScrolledRef.current,
				Boolean(listRef.current),
			)
		) {
			return;
		}

		const firstSelectedEpisode = searchedEpisodes.find((episode) =>
			selectedGuids.has(episode.guid),
		);
		if (!firstSelectedEpisode) {
			return;
		}

		const target = listRef.current?.querySelector(
			`[data-episode-guid="${firstSelectedEpisode.guid}"]`,
		);
		target?.scrollIntoView({ block: "start" });
		hasScrolledRef.current = true;
	}, [isEditMode, searchedEpisodes, selectedGuids]);

	function handleEpisodeClick(
		event: React.MouseEvent<HTMLButtonElement>,
		guid: string,
		index: number,
	) {
		if (event.shiftKey && anchorIndexRef.current !== null) {
			const start = Math.min(anchorIndexRef.current, index);
			const end = Math.max(anchorIndexRef.current, index);
			const rangeGuids = searchedEpisodes
				.slice(start, end + 1)
				.filter(
					(episode) =>
						!arcByEpisodeGuid.has(episode.guid) &&
						!queuedArcByEpisodeGuid.has(episode.guid),
				)
				.map((episode) => episode.guid);
			const shouldSelect = !selectedGuids.has(guid);

			setSelectedGuids((previous) => {
				const next = new Set(previous);
				for (const rangeGuid of rangeGuids) {
					if (shouldSelect) {
						next.add(rangeGuid);
					} else {
						next.delete(rangeGuid);
					}
				}
				return next;
			});
			// Anchor stays at the original click — don't update it on shift-click
		} else {
			setSelectedGuids((previous) => {
				const next = new Set(previous);
				if (next.has(guid)) {
					next.delete(guid);
				} else {
					next.add(guid);
				}
				return next;
			});
			anchorIndexRef.current = index;
		}
	}

	function formatDuration(minutes: number | undefined): string {
		if (!minutes) return "";
		const hours = Math.floor(minutes / 60);
		const remainingMinutes = minutes % 60;
		if (hours > 0) {
			return `${hours}h ${remainingMinutes}m`;
		}
		return `${remainingMinutes}m`;
	}

	async function handleLoadSubscriberFeed() {
		const urlToFetch = subscriberFeedUrl.trim();
		if (!urlToFetch) return;

		setEpisodes([]);
		setSelectedGuids(new Set());
		setLoadError(null);
		setEpisodeSearchQuery("");
		anchorIndexRef.current = null;
		hasScrolledRef.current = false;

		setIsLoadingEpisodes(true);
		try {
			const fetchedEpisodes = await fetchEpisodesForFeed({
				data: { feedUrl: urlToFetch },
			});
			setEpisodes([...fetchedEpisodes].sort(compareEpisodesAscending));
			if (currentEpisodeGuids && currentEpisodeGuids.length > 0) {
				setSelectedGuids(new Set(currentEpisodeGuids));
			}
		} catch {
			setLoadError(t("podcast.episodeLoadError"));
		} finally {
			setIsLoadingEpisodes(false);
		}
	}

	function handleAddAllRemaining() {
		const newEntries: QueuedArc[] = availableEpisodes.map((episode) => ({
			id: crypto.randomUUID(),
			title: episode.title,
			episodeGuids: [episode.guid],
		}));
		setQueue((previous) => [...previous, ...newEntries]);
		setSelectedGuids(new Set());
	}

	function handleQueueSelected() {
		const selectedEpisodes = episodes.filter((episode) =>
			selectedGuids.has(episode.guid),
		);
		const sortedEpisodes = [...selectedEpisodes].sort(
			(episodeA, episodeB) =>
				(episodeA.episodeNumber ?? 0) - (episodeB.episodeNumber ?? 0),
		);

		setQueue((previous) => [
			...previous,
			{
				id: crypto.randomUUID(),
				title: sortedEpisodes[0]?.title ?? "",
				episodeGuids: sortedEpisodes.map((episode) => episode.guid),
			},
		]);
		setSelectedGuids(new Set());
	}

	function handleQueueSelectedIndividually() {
		const selectedEpisodes = episodes.filter((episode) =>
			selectedGuids.has(episode.guid),
		);
		const sortedEpisodes = [...selectedEpisodes].sort(
			(episodeA, episodeB) =>
				(episodeA.episodeNumber ?? 0) - (episodeB.episodeNumber ?? 0),
		);
		const newEntries: QueuedArc[] = sortedEpisodes.map((episode) => ({
			id: crypto.randomUUID(),
			title: episode.title,
			episodeGuids: [episode.guid],
		}));

		setQueue((previous) => [...previous, ...newEntries]);
		setSelectedGuids(new Set());
	}

	function handleQueueTitleChange(id: string, title: string) {
		setQueue((previous) =>
			previous.map((item) => (item.id === id ? { ...item, title } : item)),
		);
	}

	function handleRemoveQueueItem(id: string) {
		setQueue((previous) => previous.filter((item) => item.id !== id));
	}

	function handleRemoveEpisodeFromQueuedArc(queueId: string, guid: string) {
		setQueue((previous) =>
			previous
				.map((item) =>
					item.id === queueId
						? {
								...item,
								episodeGuids: item.episodeGuids.filter(
									(episodeGuid) => episodeGuid !== guid,
								),
							}
						: item,
				)
				.filter((item) => item.episodeGuids.length > 0),
		);
	}

	function handleEditSubmit() {
		if (selectedGuids.size === 0 || !arcTitle.trim()) return;
		if (!isEditMode) return;

		const selectedEpisodes = episodes.filter((episode) =>
			selectedGuids.has(episode.guid),
		);
		const sortedEpisodes = [...selectedEpisodes].sort(
			(episodeA, episodeB) =>
				(episodeA.episodeNumber ?? 0) - (episodeB.episodeNumber ?? 0),
		);

		const totalDuration = sortedEpisodes.reduce(
			(sum, episode) => sum + (episode.durationMinutes ?? 0),
			0,
		);

		const arcMetadata = {
			creator: props.creator,
			genres: props.genres,
			feedUrl,
			episodeNumbers: sortedEpisodes
				.map((episode) => episode.episodeNumber)
				.filter((number): number is number => number !== undefined),
			episodeTitles: sortedEpisodes.map((episode) => episode.title),
			episodeGuids: sortedEpisodes.map((episode) => episode.guid),
			totalDuration: totalDuration > 0 ? totalDuration : undefined,
			firstPublishedAt: sortedEpisodes[0]?.publishedAt,
			lastPublishedAt: sortedEpisodes[sortedEpisodes.length - 1]?.publishedAt,
		};

		props.onArcUpdated?.(arcTitle.trim(), arcMetadata);
		onClose();
	}

	async function handleBatchSubmit() {
		if (queue.length === 0 || queue.some((item) => item.title.trim() === ""))
			return;
		if (isEditMode) return;

		setIsSubmitting(true);
		try {
			const arcs = queue.map((item) => {
				const sortedEpisodes = getSortedQueuedEpisodes(item, episodes);
				const totalDuration = sortedEpisodes.reduce(
					(sum, episode) => sum + (episode.durationMinutes ?? 0),
					0,
				);

				return {
					arcTitle: item.title.trim(),
					episodeGuids: sortedEpisodes.map((episode) => episode.guid),
					episodeNumbers: sortedEpisodes
						.map((episode) => episode.episodeNumber)
						.filter((number): number is number => number !== undefined),
					episodeTitles: sortedEpisodes.map((episode) => episode.title),
					totalDuration: totalDuration > 0 ? totalDuration : undefined,
					firstPublishedAt: sortedEpisodes[0]?.publishedAt,
					lastPublishedAt:
						sortedEpisodes[sortedEpisodes.length - 1]?.publishedAt,
				};
			});

			const { seriesId } = await addPodcastArcs({
				data: {
					podcastTitle: props.podcast.title,
					podcastCoverImageUrl: props.podcast.coverImageUrl,
					creator: props.podcast.metadata?.creator as string | undefined,
					genres: props.podcast.metadata?.genres as string[] | undefined,
					feedUrl,
					arcs,
				},
			});
			onClose();
			props.onArcsCreated?.();
			await navigate({
				to: "/series/$seriesId",
				params: { seriesId: String(seriesId) },
			});
		} catch {
			toast(t("podcast.addArcsError"), { variant: "destructive" });
		} finally {
			setIsSubmitting(false);
		}
	}

	function handleOpenChange(open: boolean) {
		if (!open) {
			onClose();
		}
	}

	const isEditSubmitDisabled =
		selectedGuids.size === 0 || arcTitle.trim() === "";
	const isCreateArcsDisabled =
		queue.length === 0 || queue.some((item) => item.title.trim() === "");

	const { handleSave, isSaveDisabled, saveLabel } = resolveSaveAction(
		isEditMode,
		isSubmitting,
		queue.length,
		isEditSubmitDisabled,
		isCreateArcsDisabled,
		handleEditSubmit,
		handleBatchSubmit,
		t,
	);

	const selectStepElement = (
		<SelectEpisodesStep
			isEditMode={isEditMode}
			isLoadingEpisodes={isLoadingEpisodes}
			loadError={loadError}
			hasNoEpisodes={episodes.length === 0}
			isSubscriberFeedExpanded={isSubscriberFeedExpanded}
			onToggleSubscriberFeedExpanded={() =>
				setIsSubscriberFeedExpanded(!isSubscriberFeedExpanded)
			}
			subscriberFeedUrl={subscriberFeedUrl}
			onSubscriberFeedUrlChange={setSubscriberFeedUrl}
			onLoadSubscriberFeed={handleLoadSubscriberFeed}
			availableEpisodes={availableEpisodes}
			episodeSearchQuery={episodeSearchQuery}
			onEpisodeSearchQueryChange={setEpisodeSearchQuery}
			displayedEpisodesCount={episodes.length}
			searchedEpisodes={searchedEpisodes}
			arcByEpisodeGuid={arcByEpisodeGuid}
			queuedArcByEpisodeGuid={queuedArcByEpisodeGuid}
			onQueuedArcTitleChange={handleQueueTitleChange}
			onRemoveQueuedArc={handleRemoveQueueItem}
			existingArcEpisodesByMediaItemId={existingArcEpisodesByMediaItemId}
			queuedArcEpisodesById={queuedArcEpisodesById}
			onRemoveEpisodeFromQueuedArc={handleRemoveEpisodeFromQueuedArc}
			listRef={listRef}
			selectedGuids={selectedGuids}
			onEpisodeClick={handleEpisodeClick}
			formatDuration={formatDuration}
			onAddAllRemaining={handleAddAllRemaining}
			onQueueSelected={handleQueueSelected}
			onQueueSelectedIndividually={handleQueueSelectedIndividually}
		/>
	);

	if (!isEditMode && isMobile) {
		return (
			<MobileArcPickerActivity
				isOpen={isOpen}
				onOpenChange={handleOpenChange}
				title={podcastTitle}
				description={t("podcast.arcPickerDescription")}
				onClose={onClose}
				primaryActionLabel={saveLabel}
				onPrimaryAction={handleSave}
				isPrimaryActionDisabled={isSaveDisabled}
				isPending={isSubmitting}
			>
				{selectStepElement}
			</MobileArcPickerActivity>
		);
	}

	return (
		<Dialog open={isOpen} onOpenChange={handleOpenChange}>
			<DialogContent className="sm:max-w-lg h-[36rem] max-h-[90vh] flex flex-col">
				<DialogHeader>
					<DialogTitle>
						{isEditMode ? t("podcast.editArcTitle") : podcastTitle}
					</DialogTitle>
					<DialogDescription className="sr-only">
						{t("podcast.arcPickerDescription")}
					</DialogDescription>
				</DialogHeader>

				<div className="flex flex-col gap-4 min-w-0 flex-1 min-h-0">
					{selectStepElement}

					{isEditMode && (
						<FormField label={t("podcast.arcTitle")}>
							<Input
								value={arcTitle}
								onChange={(e) => setArcTitle(e.target.value)}
								placeholder={t("podcast.arcTitlePlaceholder")}
							/>
						</FormField>
					)}

					<SaveAndCancelButtons
						onSave={handleSave}
						saveLabel={saveLabel}
						onCancel={onClose}
						isPending={isSubmitting}
						isSaveDisabled={isSaveDisabled}
					/>
				</div>
			</DialogContent>
		</Dialog>
	);
}
