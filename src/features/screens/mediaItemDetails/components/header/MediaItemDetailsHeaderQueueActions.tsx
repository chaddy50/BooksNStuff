import { useTranslation } from "react-i18next";
import { Button } from "#/components/ui/button";
import type { MediaItemDetails } from "#/features/screens/mediaItemDetails/mediaItemDetails";
import {
	getLogProgressLabelKey,
	getMostRecentRating,
	getQueueCaptionLabels,
	getRereadLabelKey,
} from "#/features/screens/mediaItemDetails/mediaItemDetailsHeader";
import { MediaItemStatus } from "#/lib/enums";
import { MediaItemDetailsHeaderQueueCaption } from "./components/MediaItemDetailsHeaderQueueCaption";

// Secondary action offered next to the primary Start/Reread button, for each
// status with no unfinished instance.
const SECONDARY_ACTION_BY_STATUS: Partial<
	Record<MediaItemStatus, { targetStatus: MediaItemStatus; labelKey: string }>
> = {
	[MediaItemStatus.BACKLOG]: {
		targetStatus: MediaItemStatus.NEXT_UP,
		labelKey: "status.next_up",
	},
	[MediaItemStatus.NEXT_UP]: {
		targetStatus: MediaItemStatus.BACKLOG,
		labelKey: "status.backlog",
	},
	[MediaItemStatus.WAITING_FOR_NEXT_RELEASE]: {
		targetStatus: MediaItemStatus.NEXT_UP,
		labelKey: "status.next_up",
	},
};

interface MediaItemDetailsHeaderQueueActionsProps {
	mediaItemDetails: MediaItemDetails;
	isUpdatingStatus: boolean;
	onStatusChange: (status: MediaItemStatus) => void;
	onRequestDrop: () => void;
}

export function MediaItemDetailsHeaderQueueActions({
	mediaItemDetails,
	isUpdatingStatus,
	onStatusChange,
	onRequestDrop,
}: MediaItemDetailsHeaderQueueActionsProps) {
	const { t } = useTranslation();
	const rating = getMostRecentRating(mediaItemDetails.instances);
	const secondaryAction = SECONDARY_ACTION_BY_STATUS[mediaItemDetails.status];
	const primaryActionLabelKey =
		mediaItemDetails.status === MediaItemStatus.COMPLETED
			? getRereadLabelKey(mediaItemDetails.type)
			: getLogProgressLabelKey(mediaItemDetails.type);
	const queueCaptionLabels = getQueueCaptionLabels(
		mediaItemDetails.status,
		mediaItemDetails.type,
		mediaItemDetails.instances,
		mediaItemDetails.expectedReleaseDate,
		mediaItemDetails.statusChangedAt,
		mediaItemDetails.droppedReason,
		t as (key: string, options?: Record<string, unknown>) => string,
	);

	return (
		<div className="flex flex-col gap-3">
			{mediaItemDetails.status !== MediaItemStatus.BACKLOG && (
				<h3 className="text-base font-semibold">
					{t(`status.${mediaItemDetails.status}` as never)}
				</h3>
			)}
			<MediaItemDetailsHeaderQueueCaption
				status={mediaItemDetails.status}
				rating={rating}
				queueCaptionLabels={queueCaptionLabels}
			/>
			<div className="flex items-center gap-2">
				<Button
					onClick={() => onStatusChange(MediaItemStatus.IN_PROGRESS)}
					disabled={isUpdatingStatus}
				>
					{t(primaryActionLabelKey as never)}
				</Button>
				{secondaryAction && (
					<Button
						variant="outline"
						onClick={() => onStatusChange(secondaryAction.targetStatus)}
						disabled={isUpdatingStatus}
					>
						{t(secondaryAction.labelKey as never)}
					</Button>
				)}
				{mediaItemDetails.status === MediaItemStatus.BACKLOG && (
					<Button
						variant="outline"
						onClick={onRequestDrop}
						disabled={isUpdatingStatus}
					>
						{t("mediaItemDetails.markAsDropped")}
					</Button>
				)}
			</div>
		</div>
	);
}
