import { useTranslation } from "react-i18next";
import { RatingStars } from "#/features/screens/mediaItemDetails/components/history/components/instance/rating/ratingStars/RatingStars";
import { InstanceMetaLine } from "#/features/screens/mediaItemDetails/components/InstanceMetaLine";
import type { SeriesDetails } from "#/features/screens/seriesDetails/seriesDetails";
import { getSeriesCaptionLabels } from "#/features/screens/seriesDetails/seriesDetailsHeader";
import { MediaItemStatus } from "#/lib/enums";

interface SeriesDetailsHeaderStatusProps {
	seriesDetails: SeriesDetails;
}

export function SeriesDetailsHeaderStatus({
	seriesDetails,
}: SeriesDetailsHeaderStatusProps) {
	const { t } = useTranslation();

	return (
		<div className="mt-3 pt-4 border-t border-border flex flex-col gap-1">
			{seriesDetails.status !== MediaItemStatus.BACKLOG && (
				<h3 className="text-base font-semibold">
					{t(`status.${seriesDetails.status}`)}
				</h3>
			)}
			<div className="flex items-center gap-4">
				<InstanceMetaLine
					labels={getSeriesCaptionLabels(
						seriesDetails,
						t as (key: string, options?: Record<string, unknown>) => string,
					)}
				/>
				{seriesDetails.status === MediaItemStatus.COMPLETED && (
					<RatingStars rating={seriesDetails.rating} />
				)}
			</div>
		</div>
	);
}
