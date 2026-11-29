import type {
	SeriesDetails,
	SeriesItem,
} from "#/features/screens/seriesDetails/seriesDetails";
import { MediaItemStatus } from "#/lib/enums";
import { formatDate } from "#/lib/utils";

export function getSharedCreator(
	items: SeriesItem[],
): { id: number; name: string } | null {
	const firstItem = items[0];
	const allItemsSameCreator =
		items.length > 0 &&
		items.every(
			(item) =>
				item.creatorId !== null && item.creatorId === firstItem?.creatorId,
		);

	if (
		!allItemsSameCreator ||
		firstItem?.creatorId == null ||
		!firstItem?.creatorName
	) {
		return null;
	}

	return { id: firstItem.creatorId, name: firstItem.creatorName };
}

/**
 * Feeds SeriesCoverMosaic from the loader's own item order (already sorted by
 * seriesBookNumber/releaseDate), so no separate query column is needed here.
 */
export function getCoverImageUrls(items: SeriesItem[]): (string | null)[] {
	return items.slice(0, 4).map((item) => item.coverImageUrl);
}

export function shouldShowNextItemCaption(
	items: SeriesItem[],
	isComplete: boolean,
): boolean {
	const hasUserCompletedAllItems = items.every(
		(item) =>
			item.status === MediaItemStatus.COMPLETED ||
			item.status === MediaItemStatus.DROPPED,
	);
	return !hasUserCompletedAllItems || !isComplete;
}

function getSeriesCompletedAt(seriesDetails: SeriesDetails): string | null {
	const { items, status } = seriesDetails;
	const allItemsCompleted =
		items.length > 0 &&
		items.every((item) => item.status === MediaItemStatus.COMPLETED);

	if (
		!allItemsCompleted ||
		status === MediaItemStatus.WAITING_FOR_NEXT_RELEASE
	) {
		return null;
	}

	return items[items.length - 1].completedAt ?? null;
}

export function getSeriesCaptionLabels(
	seriesDetails: SeriesDetails,
	t: (key: string, options?: Record<string, unknown>) => string,
): string[] {
	const labels: string[] = [];

	if (seriesDetails.nextItemStatus) {
		labels.push(
			t("seriesDetails.nextItemCaption", {
				status: t(`nextItemStatus.${seriesDetails.nextItemStatus}`),
			}),
		);
	}

	const seriesCompletedAt = getSeriesCompletedAt(seriesDetails);
	if (seriesCompletedAt) {
		labels.push(
			t("seriesDetails.completedOn", { date: formatDate(seriesCompletedAt) }),
		);
	}

	return labels;
}
