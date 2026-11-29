import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { DetailsHeaderBackdrop } from "#/components/DetailsHeaderBackdrop";
import { SeriesCompletionBadge } from "#/components/SeriesCompletionBadge";
import { SeriesCoverMosaic } from "#/components/SeriesCoverMosaic";
import { TypeBadge } from "#/components/TypeBadge";
import { RatingStars } from "#/features/screens/mediaItemDetails/components/history/components/instance/rating/ratingStars/RatingStars";
import { InstanceMetaLine } from "#/features/screens/mediaItemDetails/components/InstanceMetaLine";
import type { SeriesDetails } from "#/features/screens/seriesDetails/seriesDetails";
import {
	getCoverImageUrls,
	getSeriesCaptionLabels,
	getSharedCreator,
} from "#/features/screens/seriesDetails/seriesDetailsHeader";
import { MediaItemStatus, MediaItemType } from "#/lib/enums";
import { EditSeriesDialog } from "./EditSeriesDialog";

interface SeriesDetailsHeaderProps {
	seriesDetails: SeriesDetails;
	onRequestDelete: () => void;
	isDeleting: boolean;
}

export function SeriesDetailsHeader({
	seriesDetails,
	onRequestDelete,
	isDeleting,
}: SeriesDetailsHeaderProps) {
	const { t } = useTranslation();
	const sharedCreator = getSharedCreator(seriesDetails.items);
	const isPodcast = seriesDetails.type === MediaItemType.PODCAST;

	return (
		<DetailsHeaderBackdrop>
			<div className="relative">
				<div className="absolute top-0 right-0">
					<EditSeriesDialog
						seriesDetails={seriesDetails}
						onRequestDelete={onRequestDelete}
						isDeleting={isDeleting}
					/>
				</div>

				<div className="flex flex-col md:flex-row gap-5">
					<div className="shrink-0 w-full max-w-40 mx-auto md:mx-0 md:max-w-none md:w-48">
						<div
							className={`${isPodcast ? "aspect-square" : "aspect-2/3"} bg-muted rounded-lg overflow-hidden`}
						>
							<SeriesCoverMosaic
								coverImageUrls={getCoverImageUrls(seriesDetails.items)}
								isPodcast={isPodcast}
								className="w-full h-full"
							/>
						</div>
					</div>

					<div
						className="flex flex-col gap-2 flex-1 min-w-0 pr-10"
						data-testid="series-details-identity-column"
					>
						<div className="flex items-center gap-3 flex-wrap">
							<h1 className="text-3xl font-bold leading-tight">
								{seriesDetails.name}
							</h1>
							<TypeBadge type={seriesDetails.type} />
							<SeriesCompletionBadge isComplete={seriesDetails.isComplete} />
						</div>

						<p className="text-sm flex flex-wrap items-center gap-1.5">
							{sharedCreator && (
								<>
									<Link
										to="/creator/$creatorId"
										params={{ creatorId: String(sharedCreator.id) }}
										className="hover:underline"
									>
										{sharedCreator.name}
									</Link>
									<span className="text-muted-foreground">&middot;</span>
								</>
							)}
							<span className="text-muted-foreground">
								{t("seriesDetails.itemCount", {
									count: seriesDetails.items.length,
								})}
							</span>
						</p>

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
										t as (
											key: string,
											options?: Record<string, unknown>,
										) => string,
									)}
								/>
								{seriesDetails.status === MediaItemStatus.COMPLETED && (
									<RatingStars rating={seriesDetails.rating} />
								)}
							</div>
						</div>
					</div>
				</div>
			</div>
		</DetailsHeaderBackdrop>
	);
}
