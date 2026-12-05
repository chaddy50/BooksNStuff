import type {
	SeriesDetails,
	SeriesItem,
} from "#/features/screens/seriesDetails/seriesDetails";
import { MediaItemStatus, NextItemStatus } from "#/lib/enums";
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

/** The soonest expectedReleaseDate across the series' still-waiting items, or null. */
function getSeriesExpectedReleaseDate(items: SeriesItem[]): string | null {
	return (
		items
			.filter(
				(item) =>
					item.status === MediaItemStatus.WAITING_FOR_NEXT_RELEASE &&
					item.expectedReleaseDate,
			)
			.map((item) => item.expectedReleaseDate as string)
			.sort()[0] ?? null
	);
}

function getNextItemCaption(
	seriesDetails: SeriesDetails,
	t: (key: string, options?: Record<string, unknown>) => string,
): string | null {
	const { nextItemStatus } = seriesDetails;

	if (nextItemStatus === NextItemStatus.WAITING_FOR_RELEASE) {
		const expectedReleaseDate = getSeriesExpectedReleaseDate(
			seriesDetails.items,
		);
		return expectedReleaseDate
			? t("seriesDetails.nextItemReleases", {
					date: formatDate(expectedReleaseDate),
				})
			: t("seriesDetails.nextItemNotYetReleased");
	}

	if (nextItemStatus === NextItemStatus.PURCHASED) {
		return t("seriesDetails.nextItemPurchased");
	}

	if (nextItemStatus === NextItemStatus.AVAILABLE) {
		return t("seriesDetails.nextItemAvailable");
	}

	return null;
}

export function getSeriesCaptionLabels(
	seriesDetails: SeriesDetails,
	t: (key: string, options?: Record<string, unknown>) => string,
): string[] {
	const labels: string[] = [];

	const nextItemCaption = getNextItemCaption(seriesDetails, t);
	if (nextItemCaption) {
		labels.push(nextItemCaption);
	}

	const seriesCompletedAt = getSeriesCompletedAt(seriesDetails);
	if (seriesCompletedAt) {
		labels.push(
			t("seriesDetails.completedOn", { date: formatDate(seriesCompletedAt) }),
		);
	}

	if (
		seriesDetails.status === MediaItemStatus.DROPPED &&
		seriesDetails.statusChangedAt
	) {
		labels.push(
			t("seriesDetails.droppedOn", {
				date: formatDate(seriesDetails.statusChangedAt),
			}),
		);
	}

	return labels;
}
