import type {
	SeriesDetails,
	SeriesItem,
} from "#/features/screens/seriesDetails/seriesDetails";
import { MediaItemStatus, NextItemStatus } from "#/lib/enums";
import { formatDate } from "#/lib/utils";

/**
 * Creators common to every item in the series, in the first item's credited
 * order. A series co-written throughout by two authors returns both; a series
 * where even one item is missing a creator, or the sets differ, returns [].
 */
export function getSharedCreators(
	items: SeriesItem[],
): Array<{ id: number; name: string }> {
	if (items.length === 0) return [];

	const [firstItem, ...restItems] = items;
	const firstCreators = firstItem?.creators ?? [];
	if (firstCreators.length === 0) return [];

	const restCreatorIdSets = restItems.map(
		(item) => new Set((item.creators ?? []).map((c) => c.id)),
	);

	return firstCreators.filter((creator) =>
		restCreatorIdSets.every((idSet) => idSet.has(creator.id)),
	);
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
