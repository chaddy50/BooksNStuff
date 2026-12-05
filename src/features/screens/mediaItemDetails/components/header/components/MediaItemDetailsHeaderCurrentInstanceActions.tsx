import { Fragment } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "#/components/ui/button";

interface MediaItemDetailsHeaderCurrentInstanceActionsProps {
	isInProgress: boolean;
	isOnHold: boolean;
	isUpdatingStatus: boolean;
	onReviewAndComplete: () => void;
	onPutOnHold: () => void;
	onResume: () => void;
	onRequestDrop: () => void;
}

export function MediaItemDetailsHeaderCurrentInstanceActions({
	isInProgress,
	isOnHold,
	isUpdatingStatus,
	onReviewAndComplete,
	onPutOnHold,
	onResume,
	onRequestDrop,
}: MediaItemDetailsHeaderCurrentInstanceActionsProps) {
	const { t } = useTranslation();

	if (isInProgress) {
		return (
			<Fragment>
				<Button onClick={onReviewAndComplete} disabled={isUpdatingStatus}>
					{t("mediaItemDetails.reviewAndComplete")}
				</Button>
				<Button
					variant="outline"
					onClick={onPutOnHold}
					disabled={isUpdatingStatus}
				>
					{t("status.on_hold")}
				</Button>
				<Button
					variant="outline"
					onClick={onRequestDrop}
					disabled={isUpdatingStatus}
				>
					{t("mediaItemDetails.markAsDropped")}
				</Button>
			</Fragment>
		);
	}

	return (
		<Fragment>
			<Button onClick={onResume} disabled={isUpdatingStatus}>
				{t("mediaItemDetails.resume")}
			</Button>
			{isOnHold && (
				<Button
					variant="outline"
					onClick={onRequestDrop}
					disabled={isUpdatingStatus}
				>
					{t("mediaItemDetails.markAsDropped")}
				</Button>
			)}
		</Fragment>
	);
}
