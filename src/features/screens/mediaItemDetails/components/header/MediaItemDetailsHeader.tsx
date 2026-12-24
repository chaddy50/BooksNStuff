import { useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { DetailsHeaderBackdrop } from "#/components/DetailsHeaderBackdrop";
import { ProgressBar } from "#/components/ProgressBar";
import { RatingStars } from "#/features/screens/mediaItemDetails/components/history/components/instance/rating/ratingStars/RatingStars";
import { Artwork } from "#/features/screens/mediaItemDetails/components/metadata/components/Artwork";
import { EditMetadataDialog } from "#/features/screens/mediaItemDetails/components/metadata/components/EditMetadataDialog";
import { Title } from "#/features/screens/mediaItemDetails/components/metadata/components/Title";
import type { InstanceEditorState } from "#/features/screens/mediaItemDetails/components/useInstanceEditorState";
import {
	type MediaItemDetails,
	type SeriesCompletionConfirmation,
	updateMediaItemStatus,
} from "#/features/screens/mediaItemDetails/mediaItemDetails";
import {
	getMostRecentRating,
	getPageCount,
	getTotalSeasons,
	getUnfinishedInstance,
} from "#/features/screens/mediaItemDetails/mediaItemDetailsHeader";
import { MediaItemStatus } from "#/lib/enums";
import { getLocalDateString } from "#/lib/utils";
import { DropMediaItemDialog } from "./components/DropMediaItemDialog";
import { MediaItemDetailsHeaderCurrentInstance } from "./MediaItemDetailsHeaderCurrentInstance";
import { MediaItemDetailsHeaderMetaList } from "./MediaItemDetailsHeaderMetaList";
import { MediaItemDetailsHeaderPurchaseStatus } from "./MediaItemDetailsHeaderPurchaseStatus";
import { MediaItemDetailsHeaderQueueActions } from "./MediaItemDetailsHeaderQueueActions";
import { MediaItemDetailsHeaderReviewModal } from "./MediaItemDetailsHeaderReviewModal";

interface MediaItemDetailsHeaderProps {
	mediaItemDetails: MediaItemDetails;
	editorState: InstanceEditorState;
	onSeriesCompletionNeeded: (
		confirmation: SeriesCompletionConfirmation,
	) => void;
	onRequestDelete: () => void;
	isDeleting: boolean;
}

export function MediaItemDetailsHeader(props: MediaItemDetailsHeaderProps) {
	const {
		mediaItemDetails,
		editorState,
		onSeriesCompletionNeeded,
		onRequestDelete,
		isDeleting,
	} = props;
	const router = useRouter();
	const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
	const [isDropDialogOpen, setIsDropDialogOpen] = useState(false);
	const rating = getMostRecentRating(mediaItemDetails.instances);
	const unfinishedInstance = getUnfinishedInstance(mediaItemDetails.instances);
	const totalSeasons = getTotalSeasons(
		mediaItemDetails.type,
		mediaItemDetails.metadata,
	);
	const pageCount = getPageCount(
		mediaItemDetails.type,
		mediaItemDetails.metadata,
	);

	async function handleStatusChange(nextStatus: MediaItemStatus) {
		setIsUpdatingStatus(true);
		try {
			await updateMediaItemStatus({
				data: {
					mediaItemId: mediaItemDetails.id,
					status: nextStatus,
					today: getLocalDateString(new Date()),
				},
			});
			router.invalidate();
		} finally {
			setIsUpdatingStatus(false);
		}
	}

	function handleSaved() {
		router.invalidate();
	}

	async function handleConfirmDrop(reason: string) {
		setIsUpdatingStatus(true);
		try {
			await updateMediaItemStatus({
				data: {
					mediaItemId: mediaItemDetails.id,
					status: MediaItemStatus.DROPPED,
					today: getLocalDateString(new Date()),
					dropReason: reason,
				},
			});
			router.invalidate();
			setIsDropDialogOpen(false);
		} finally {
			setIsUpdatingStatus(false);
		}
	}

	const instanceOrStatusContent = unfinishedInstance ? (
		<MediaItemDetailsHeaderCurrentInstance
			instance={unfinishedInstance}
			mediaItemId={mediaItemDetails.id}
			mediaItemType={mediaItemDetails.type}
			status={mediaItemDetails.status}
			statusChangedAt={mediaItemDetails.statusChangedAt}
			droppedReason={mediaItemDetails.droppedReason}
			pageCount={pageCount}
			onReviewAndComplete={editorState.openReviewAndComplete}
			onRequestDrop={() => setIsDropDialogOpen(true)}
		/>
	) : (
		<MediaItemDetailsHeaderQueueActions
			mediaItemDetails={mediaItemDetails}
			isUpdatingStatus={isUpdatingStatus}
			onStatusChange={handleStatusChange}
			onRequestDrop={() => setIsDropDialogOpen(true)}
		/>
	);

	return (
		<DetailsHeaderBackdrop>
			<div className="relative">
				<div className="absolute top-0 right-0">
					<EditMetadataDialog
						mediaItemDetails={mediaItemDetails}
						onSeriesCompletionNeeded={onSeriesCompletionNeeded}
						onRequestDelete={onRequestDelete}
						isDeleting={isDeleting}
					/>
				</div>

				<div className="flex flex-col md:flex-row gap-5">
					<Artwork mediaItemDetails={mediaItemDetails} />

					<div
						className="flex flex-col gap-2 flex-1 min-w-0"
						data-testid="media-item-details-identity-column"
					>
						<Title mediaItemDetails={mediaItemDetails} className="pr-10" />
						<MediaItemDetailsHeaderMetaList
							mediaItemDetails={mediaItemDetails}
						/>
						<MediaItemDetailsHeaderPurchaseStatus
							mediaItemDetails={mediaItemDetails}
						/>

						{mediaItemDetails.status !== MediaItemStatus.COMPLETED && (
							<RatingStars rating={rating} />
						)}
					</div>
				</div>

				<div className="mt-3 pt-4 border-t border-border">
					{instanceOrStatusContent}
				</div>
			</div>

			{unfinishedInstance && (
				<div className="mt-4 md:mt-5 -mx-4 -mb-4 md:-mx-5 md:-mb-5">
					<ProgressBar
						status={MediaItemStatus.IN_PROGRESS}
						progressPercent={unfinishedInstance.progressPercent}
					/>
				</div>
			)}

			<MediaItemDetailsHeaderReviewModal
				unfinishedInstance={unfinishedInstance}
				editorState={editorState}
				mediaItemDetails={mediaItemDetails}
				totalSeasons={totalSeasons}
				onSaved={handleSaved}
				onSeriesCompletionNeeded={onSeriesCompletionNeeded}
			/>

			<DropMediaItemDialog
				open={isDropDialogOpen}
				onClose={() => setIsDropDialogOpen(false)}
				onConfirm={handleConfirmDrop}
				isSubmitting={isUpdatingStatus}
			/>
		</DetailsHeaderBackdrop>
	);
}
