import { z } from "zod";

import {
	mediaItemStatusEnum,
	mediaTypeEnum,
	purchaseStatusEnum,
} from "#/database/schema";
import { MediaItemStatus, PurchaseStatus } from "#/lib/enums";
import { SERIES_SORT_FIELDS, VIEW_ITEM_SORT_FIELDS } from "#/lib/sortFields";

/**
 * The filter and sort options shared by the library, series, and custom view
 * screens. It lives here rather than beside any one of them because it is also
 * the `validateSearch` schema for their routes, so every consumer would
 * otherwise have to reach into a sibling feature for it.
 */
export const filterAndSortOptionsSchema = z.object({
	mediaTypes: z.array(z.enum(mediaTypeEnum.enumValues)).optional(),
	statuses: z.array(z.enum(mediaItemStatusEnum.enumValues)).optional(),
	purchaseStatuses: z.array(z.enum(purchaseStatusEnum.enumValues)).optional(),
	completedThisYear: z.boolean().optional(),
	completedDateStart: z.string().optional(),
	completedDateEnd: z.string().optional(),
	isSeriesOngoing: z.boolean().optional(),
	tags: z.array(z.string()).optional(),
	genres: z.array(z.string()).optional(),
	sortBy: z.enum([...VIEW_ITEM_SORT_FIELDS, ...SERIES_SORT_FIELDS]).optional(),
	sortDirection: z.enum(["asc", "desc"]).optional(),
	titleQuery: z.string().optional(),
	creators: z.array(z.string()).optional(),
});

/**
 * True when a view's filters pin its results to exactly one purchase status.
 * Every card on screen then shares that status, so callers suppress the
 * purchase badge as redundant.
 */
export function isFilteredToSinglePurchaseStatus(
	purchaseStatuses: PurchaseStatus[] | null | undefined,
): boolean {
	return purchaseStatuses?.length === 1;
}

/**
 * True when a view's filters pin its results to exactly one status. Every card
 * on screen then shares that status, so callers suppress the status badge as
 * redundant.
 */
export function isFilteredToSingleStatus(
	statuses: MediaItemStatus[] | null | undefined,
): boolean {
	return statuses?.length === 1;
}

/**
 * True when a completed count is worth showing — that is, when the filters still
 * let it vary. A view of finished items has a completed count equal to its
 * total, and a view that excludes them has one that is always zero.
 */
export function shouldShowCompletedCount(
	statuses: MediaItemStatus[] | null | undefined,
): boolean {
	return !isCountDeterminedByFilter(statuses, MediaItemStatus.COMPLETED);
}

/**
 * True when the filters pin the results to finished items and nothing else.
 *
 * Such a view is a record of what has been read/watched/played, so what was paid
 * for along the way is beside the point — callers use this to drop the purchased
 * count as well.
 */
export function isFilteredToCompletedOnly(
	statuses: MediaItemStatus[] | null | undefined,
): boolean {
	return (
		isFilteredToSingleStatus(statuses) &&
		statuses?.[0] === MediaItemStatus.COMPLETED
	);
}

/** True when a dropped count is worth showing. See {@link shouldShowCompletedCount}. */
export function shouldShowDroppedCount(
	statuses: MediaItemStatus[] | null | undefined,
): boolean {
	return !isCountDeterminedByFilter(statuses, MediaItemStatus.DROPPED);
}

/**
 * True when a purchased count is worth showing. See {@link shouldShowCompletedCount}.
 * Free counts as owned here too, the same as Purchased.
 */
export function shouldShowPurchasedCount(
	purchaseStatuses: PurchaseStatus[] | null | undefined,
): boolean {
	return !isCountDeterminedByFilter(purchaseStatuses, [
		PurchaseStatus.PURCHASED,
		PurchaseStatus.FREE,
	]);
}

// ---------------------------------------------------------------------------
// Private helpers
// ---------------------------------------------------------------------------

/**
 * Whether the filter alone already fixes the count of `values`, leaving it no
 * room to differ from either zero or the result total. `values` may be
 * several equivalent values (e.g. Purchased and Free both counting as owned).
 */
function isCountDeterminedByFilter<T>(
	selected: T[] | null | undefined,
	values: T | T[],
): boolean {
	if (!selected?.length) {
		return false;
	}
	const matchValues = Array.isArray(values) ? values : [values];
	if (!selected.some((item) => matchValues.includes(item))) {
		return true;
	}
	return selected.every((item) => matchValues.includes(item));
}
