import { useRouter } from "@tanstack/react-router";
import { Pencil } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { DeleteButton } from "#/components/DeleteButton";
import { useIsMobile } from "#/components/hooks/useIsMobile";
import { useToast } from "#/components/hooks/useToast";
import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import {
	RESPONSIVE_DIALOG_MOBILE_DESTRUCTIVE_CLASSNAME,
	ResponsiveDialog,
	ResponsiveDialogBody,
	ResponsiveDialogDescription,
	ResponsiveDialogFooter,
	ResponsiveDialogHeader,
	ResponsiveDialogTitle,
} from "#/components/ui/responsive-dialog";
import { Textarea } from "#/components/ui/textarea";
import { PodcastArcPickerDialog } from "#/features/mediaItemSearch/components/podcastArcPicker/PodcastArcPickerDialog";
import {
	type MediaItemDetails,
	type SeriesCompletionConfirmation,
	updateMediaItemCreator,
	updateMediaItemMetadata,
	updateMediaItemSeries,
} from "#/features/screens/mediaItemDetails/mediaItemDetails";
import { MediaItemType } from "#/lib/enums";
import { saveMediaItemGenre } from "#/lib/genres/genres";
import { getReleaseYear, releaseYearToDate } from "#/lib/releaseDate";
import { saveMediaItemTags } from "#/lib/tags";
import { BookFields } from "./editMetadata/BookFields";
import { FormField } from "./editMetadata/FormField";
import { GameFields } from "./editMetadata/GameFields";
import { GenreField, type GenreFieldValue } from "./editMetadata/GenreField";
import { MovieFields } from "./editMetadata/MovieFields";
import {
	MultiCreatorField,
	type MultiCreatorFieldValue,
} from "./editMetadata/MultiCreatorField";
import { SeriesField, type SeriesFieldValue } from "./editMetadata/SeriesField";
import { StatusFields } from "./editMetadata/StatusFields";
import { TvShowFields } from "./editMetadata/TvShowFields";
import { TagsEditor } from "./TagsEditor";

interface EditMetadataDialogProps {
	mediaItemDetails: MediaItemDetails;
	onSeriesCompletionNeeded: (
		confirmation: SeriesCompletionConfirmation,
	) => void;
	onRequestDelete: () => void;
	isDeleting: boolean;
}

function resolveSeriesSelection(seriesFieldValue: SeriesFieldValue) {
	return {
		seriesId:
			seriesFieldValue.mode === "existing" ? seriesFieldValue.seriesId : null,
		newSeriesName:
			seriesFieldValue.mode === "new"
				? seriesFieldValue.name.trim()
				: undefined,
	};
}

function resolveCreatorSelection(creatorFieldValue: MultiCreatorFieldValue) {
	return creatorFieldValue.map((entry) =>
		entry.mode === "existing"
			? { mode: "existing" as const, creatorId: entry.creatorId }
			: { mode: "new" as const, name: entry.name.trim() },
	);
}

/** The single legacy creatorId/creatorName pair, for data that predates the join table. */
function legacyCreatorEntry(
	mediaItemDetails: MediaItemDetails,
): { mode: "existing"; creatorId: number; name: string } | null {
	const { creatorId, creatorName } = mediaItemDetails;
	if (!creatorId || !creatorName) return null;
	return { mode: "existing", creatorId, name: creatorName };
}

/** Falls back to the single legacy creatorId/creatorName pair for data that predates the join table. */
function initialCreatorFieldValue(
	mediaItemDetails: MediaItemDetails,
): MultiCreatorFieldValue {
	if (mediaItemDetails.creators && mediaItemDetails.creators.length > 0) {
		return mediaItemDetails.creators.map((creator) => ({
			mode: "existing" as const,
			creatorId: creator.id,
			name: creator.name,
		}));
	}
	const legacyEntry = legacyCreatorEntry(mediaItemDetails);
	if (legacyEntry) {
		return [legacyEntry];
	}
	return [];
}

function resolveGenreName(genreFieldValue: GenreFieldValue) {
	return genreFieldValue.mode === "set" ? genreFieldValue.name.trim() : null;
}

export function EditMetadataDialog(props: EditMetadataDialogProps) {
	const {
		mediaItemDetails,
		onSeriesCompletionNeeded,
		onRequestDelete,
		isDeleting,
	} = props;
	const { t } = useTranslation();
	const router = useRouter();
	const { toast } = useToast();
	const isMobile = useIsMobile();

	const [isOpen, setIsOpen] = useState(false);
	const [isArcDialogOpen, setIsArcDialogOpen] = useState(false);
	const [isSaving, setIsSaving] = useState(false);

	const rawMetadata = (mediaItemDetails.metadata ?? {}) as Record<
		string,
		unknown
	>;
	const feedUrl =
		typeof rawMetadata.feedUrl === "string" ? rawMetadata.feedUrl : undefined;

	const [title, setTitle] = useState(mediaItemDetails.title ?? "");
	const [description, setDescription] = useState(
		mediaItemDetails.description ?? "",
	);
	const [coverImageUrl, setCoverImageUrl] = useState(
		mediaItemDetails.coverImageUrl ?? "",
	);
	const [releaseYear, setReleaseYear] = useState(
		getReleaseYear(mediaItemDetails.releaseDate)?.toString() ?? "",
	);
	const [typeMetadata, setTypeMetadata] =
		useState<Record<string, unknown>>(rawMetadata);
	const currentEpisodeGuids = Array.isArray(typeMetadata.episodeGuids)
		? (typeMetadata.episodeGuids as string[])
		: [];
	const [seriesFieldValue, setSeriesFieldValue] = useState<SeriesFieldValue>(
		mediaItemDetails.seriesId !== null &&
			mediaItemDetails.seriesId !== undefined
			? { mode: "existing", seriesId: mediaItemDetails.seriesId }
			: { mode: "none" },
	);
	const [creatorFieldValue, setCreatorFieldValue] =
		useState<MultiCreatorFieldValue>(() =>
			initialCreatorFieldValue(mediaItemDetails),
		);
	const [genreFieldValue, setGenreFieldValue] = useState<GenreFieldValue>(
		mediaItemDetails.genreName !== null &&
			mediaItemDetails.genreName !== undefined
			? { mode: "set", name: mediaItemDetails.genreName }
			: { mode: "none" },
	);
	const [pendingTags, setPendingTags] = useState<string[]>(
		mediaItemDetails.tags,
	);

	const isSaveDisabled =
		isSaving ||
		(seriesFieldValue.mode === "new" && seriesFieldValue.name.trim() === "") ||
		creatorFieldValue.some(
			(entry) => entry.mode === "new" && entry.name.trim() === "",
		) ||
		(genreFieldValue.mode === "set" && genreFieldValue.name.trim() === "");

	async function handleSave() {
		setIsSaving(true);
		try {
			await updateMediaItemMetadata({
				data: {
					mediaItemId: mediaItemDetails.id,
					title,
					description: description || undefined,
					coverImageUrl: coverImageUrl || undefined,
					releaseDate: releaseYearToDate(Number(releaseYear)),
					metadata: typeMetadata,
				},
			});

			await updateMediaItemSeries({
				data: {
					mediaItemId: mediaItemDetails.id,
					type: mediaItemDetails.type,
					...resolveSeriesSelection(seriesFieldValue),
				},
			});

			await updateMediaItemCreator({
				data: {
					mediaItemId: mediaItemDetails.id,
					type: mediaItemDetails.type,
					creators: resolveCreatorSelection(creatorFieldValue),
				},
			});

			await saveMediaItemGenre({
				data: {
					mediaItemId: mediaItemDetails.id,
					genreName: resolveGenreName(genreFieldValue),
				},
			});

			await saveMediaItemTags({
				data: { mediaItemId: mediaItemDetails.id, tagNames: pendingTags },
			});

			router.invalidate();
			setIsOpen(false);
		} catch (err) {
			toast(err instanceof Error ? err.message : "Failed to save changes.", {
				variant: "destructive",
			});
		} finally {
			setIsSaving(false);
		}
	}

	return (
		<>
			<Button
				variant="ghost"
				size="icon-sm"
				onClick={() => setIsOpen(true)}
				aria-label={t("mediaItemDetails.edit")}
				className="text-muted-foreground hover:text-foreground"
			>
				<Pencil />
			</Button>

			<ResponsiveDialog
				open={isOpen}
				onOpenChange={(open) => !open && setIsOpen(false)}
			>
				<ResponsiveDialogHeader
					close={{
						label: t("mediaItemDetails.cancel"),
						onClick: () => setIsOpen(false),
						disabled: isSaving,
					}}
					save={{
						label: t("mediaItemDetails.save"),
						onClick: handleSave,
						disabled: isSaveDisabled,
					}}
				>
					<ResponsiveDialogTitle>
						{t("mediaItemDetails.edit")}
					</ResponsiveDialogTitle>
				</ResponsiveDialogHeader>

				<ResponsiveDialogBody className="flex flex-col gap-4 md:max-h-[65vh] md:overflow-y-auto md:pr-1">
					<ResponsiveDialogDescription className="sr-only">
						{t("mediaItemDetails.editMetadataDescription")}
					</ResponsiveDialogDescription>

					<FormField label={t("metadata.title")}>
						<Input value={title} onChange={(e) => setTitle(e.target.value)} />
					</FormField>

					<StatusFields
						mediaItemDetails={mediaItemDetails}
						onSeriesCompletionNeeded={onSeriesCompletionNeeded}
					/>

					<FormField label={t("metadata.description")}>
						<Textarea
							value={description}
							onChange={(e) => setDescription(e.target.value)}
							rows={3}
						/>
					</FormField>

					<FormField label={t("metadata.coverImage")}>
						<Input
							value={coverImageUrl}
							onChange={(e) => setCoverImageUrl(e.target.value)}
							placeholder="https://..."
						/>
					</FormField>

					<FormField label={t("mediaItemDetails.releaseDate")}>
						<Input
							type="number"
							min={-4712}
							max={new Date().getFullYear() + 5}
							placeholder={new Date().getFullYear().toString()}
							value={releaseYear}
							onChange={(e) => setReleaseYear(e.target.value)}
						/>
					</FormField>

					<SeriesField
						type={mediaItemDetails.type}
						initialSeriesId={mediaItemDetails.seriesId ?? null}
						onChange={setSeriesFieldValue}
					/>

					<MultiCreatorField
						label={
							mediaItemDetails.type === MediaItemType.BOOK
								? t("metadata.author")
								: mediaItemDetails.type === MediaItemType.MOVIE
									? t("metadata.director")
									: mediaItemDetails.type === MediaItemType.VIDEO_GAME
										? t("metadata.developer")
										: t("metadata.creator")
						}
						initialValue={creatorFieldValue}
						onChange={setCreatorFieldValue}
					/>

					<GenreField
						initialGenreName={mediaItemDetails.genreName ?? null}
						onChange={setGenreFieldValue}
					/>

					{mediaItemDetails.type === MediaItemType.BOOK && (
						<BookFields rawMetadata={rawMetadata} onChange={setTypeMetadata} />
					)}

					{mediaItemDetails.type === MediaItemType.MOVIE && (
						<MovieFields rawMetadata={rawMetadata} onChange={setTypeMetadata} />
					)}

					{mediaItemDetails.type === MediaItemType.TV_SHOW && (
						<TvShowFields
							rawMetadata={rawMetadata}
							onChange={setTypeMetadata}
						/>
					)}

					{mediaItemDetails.type === MediaItemType.VIDEO_GAME && (
						<GameFields rawMetadata={rawMetadata} onChange={setTypeMetadata} />
					)}

					{mediaItemDetails.type === MediaItemType.PODCAST && feedUrl && (
						<FormField label={t("podcast.episodes")}>
							<div className="flex items-center gap-3">
								<span className="text-sm text-muted-foreground">
									{currentEpisodeGuids.length} {t("podcast.episodesCount")}
								</span>
								<Button
									variant="outline"
									size="sm"
									type="button"
									onClick={() => setIsArcDialogOpen(true)}
								>
									{t("podcast.editEpisodes")}
								</Button>
							</div>
						</FormField>
					)}

					<TagsEditor
						pendingTags={pendingTags}
						onPendingTagsChange={setPendingTags}
					/>

					{isMobile && (
						<DeleteButton
							onClick={onRequestDelete}
							disabled={isDeleting}
							className={RESPONSIVE_DIALOG_MOBILE_DESTRUCTIVE_CLASSNAME}
						>
							{t("mediaItemDetails.removeFromLibrary")}
						</DeleteButton>
					)}
				</ResponsiveDialogBody>

				<ResponsiveDialogFooter>
					<DeleteButton onClick={onRequestDelete} disabled={isDeleting}>
						{t("mediaItemDetails.removeFromLibrary")}
					</DeleteButton>
					<Button
						variant="outline"
						onClick={() => setIsOpen(false)}
						disabled={isSaving}
					>
						{t("mediaItemDetails.cancel")}
					</Button>
					<Button onClick={handleSave} disabled={isSaveDisabled}>
						{t("mediaItemDetails.save")}
					</Button>
				</ResponsiveDialogFooter>
			</ResponsiveDialog>

			{feedUrl && (
				<PodcastArcPickerDialog
					isOpen={isArcDialogOpen}
					onClose={() => setIsArcDialogOpen(false)}
					mode="edit"
					mediaItemId={mediaItemDetails.id}
					currentArcTitle={mediaItemDetails.title ?? ""}
					feedUrl={feedUrl}
					currentEpisodeGuids={currentEpisodeGuids}
					podcastTitle={
						mediaItemDetails.seriesName ?? mediaItemDetails.title ?? ""
					}
					podcastCoverImageUrl={mediaItemDetails.coverImageUrl ?? undefined}
					creator={
						typeof rawMetadata.creator === "string"
							? rawMetadata.creator
							: undefined
					}
					genres={
						Array.isArray(rawMetadata.genres)
							? (rawMetadata.genres as string[])
							: undefined
					}
					onArcUpdated={(newArcTitle, updatedMetadata) => {
						setTitle(newArcTitle);
						setTypeMetadata((previous) =>
							Object.assign({}, previous, updatedMetadata),
						);
						if (typeof updatedMetadata.firstPublishedAt === "string") {
							const year = new Date(
								updatedMetadata.firstPublishedAt,
							).getFullYear();
							if (!Number.isNaN(year)) {
								setReleaseYear(String(year));
							}
						}
					}}
				/>
			)}
		</>
	);
}
