import { MediaItemStatus, NextItemStatus, PurchaseStatus } from "#/lib/enums";
import { findFirstMatchAfterIndex, findLastIndexWhere } from "#/lib/utils";

function isDoneStatus(status: MediaItemStatus): boolean {
	return (
		status === MediaItemStatus.COMPLETED || status === MediaItemStatus.DROPPED
	);
}

/** Free counts as owned here, the same as Purchased. */
function isOwnedPurchaseStatus(purchaseStatus: string): boolean {
	return (
		purchaseStatus === PurchaseStatus.PURCHASED ||
		purchaseStatus === PurchaseStatus.FREE
	);
}

/** All items finished — DROPPED wins over COMPLETED if any item was dropped. */
function resolveAllDoneStatus(doneItems: MediaItemStatus[]): MediaItemStatus {
	return doneItems.some((s) => s === MediaItemStatus.DROPPED)
		? MediaItemStatus.DROPPED
		: MediaItemStatus.COMPLETED;
}

/** The series is deliberately paused — waiting for releases, or on hold. */
function resolvePausedStatus(
	activeItems: MediaItemStatus[],
): MediaItemStatus | null {
	if (
		activeItems.every((s) => s === MediaItemStatus.WAITING_FOR_NEXT_RELEASE)
	) {
		return MediaItemStatus.WAITING_FOR_NEXT_RELEASE;
	}
	if (activeItems.some((s) => s === MediaItemStatus.ON_HOLD)) {
		return MediaItemStatus.ON_HOLD;
	}
	return null;
}

/** An in-progress item dominates; otherwise the series may be done or paused. */
function resolveStatusFromActiveItems(
	doneItems: MediaItemStatus[],
	activeItems: MediaItemStatus[],
): MediaItemStatus | null {
	if (activeItems.some((s) => s === MediaItemStatus.IN_PROGRESS)) {
		return MediaItemStatus.IN_PROGRESS;
	}
	if (activeItems.length === 0) {
		return resolveAllDoneStatus(doneItems);
	}
	return resolvePausedStatus(activeItems);
}

/**
 * Some items done, some still remaining — series is in progress, unless the
 * user deliberately paused/parked it and nothing is genuinely active yet.
 * ON_HOLD is a deliberate, sticky choice, so this shouldn't silently override
 * it the way a genuinely in-progress item does. WAITING_FOR_NEXT_RELEASE is
 * different: it tracks a factual, re-checkable condition rather than a
 * deliberate choice, so once no active item is actually waiting anymore, it
 * falls through to the same inference a never-paused series would get.
 */
function resolvePartiallyDoneStatus(
	currentStatus: MediaItemStatus | undefined,
): MediaItemStatus {
	if (currentStatus === MediaItemStatus.ON_HOLD) return currentStatus;
	return MediaItemStatus.IN_PROGRESS;
}

/**
 * Derive the series status from its items' statuses.
 * Returns null when no status update is warranted (all items are still BACKLOG).
 */
export function inferSeriesStatus(
	statuses: MediaItemStatus[],
	currentStatus?: MediaItemStatus,
): MediaItemStatus | null {
	if (statuses.length === 0) {
		return null;
	}

	const doneItems = statuses.filter(isDoneStatus);
	const activeItems = statuses.filter((s) => !isDoneStatus(s));

	const activeStatus = resolveStatusFromActiveItems(doneItems, activeItems);
	if (activeStatus) {
		return activeStatus;
	}

	if (doneItems.length > 0) {
		return resolvePartiallyDoneStatus(currentStatus);
	}

	// Same reasoning as resolvePartiallyDoneStatus: WAITING_FOR_NEXT_RELEASE
	// self-resolves once no active item is actually waiting anymore, instead
	// of sticking around the way a deliberate ON_HOLD pause does.
	if (currentStatus === MediaItemStatus.WAITING_FOR_NEXT_RELEASE) {
		return MediaItemStatus.BACKLOG;
	}

	// No items started yet — leave series status as-is
	return null;
}

/**
 * Pure function: given an already-sorted list of series items, return the next
 * item the user should pick up. "Next" means the first BACKLOG item after the
 * last item the user has engaged with (any status other than BACKLOG).
 *
 * If no item has been engaged with yet (all are BACKLOG), returns the first
 * item in the list — the logical starting point for a new series.
 *
 * Returns null when the list is empty or no BACKLOG items remain after the
 * last engaged item.
 */
export function findNextSeriesItem(
	items: Array<{ id: number; status: MediaItemStatus; purchaseStatus: string }>,
): { id: number; purchaseStatus: string } | null {
	if (items.length === 0) {
		return null;
	}

	const lastEngagedIndex = findLastIndexWhere(
		items,
		(item) => item.status !== MediaItemStatus.BACKLOG,
	);

	if (lastEngagedIndex === -1) {
		// No item has been engaged with — return the first item as the starting point.
		return items[0] ?? null;
	}

	const nextItem = findFirstMatchAfterIndex(
		items,
		lastEngagedIndex,
		(item) => item.status === MediaItemStatus.BACKLOG,
	);

	return nextItem ?? null;
}

/**
 * Derive a series' `nextItemStatus` at read time instead of storing it.
 *
 * This reads only the items themselves, not `series.status` — that column
 * can be stale (e.g. `syncSeriesStatus` leaves it untouched once every item
 * regresses to BACKLOG, since "nothing started yet" and "just un-paused" are
 * indistinguishable to it), so it can't be trusted as a stand-in for "is the
 * next item actually still waiting for release".
 */
export function deriveNextItemStatus(
	items: Array<{
		id: number;
		status: MediaItemStatus;
		purchaseStatus: PurchaseStatus;
	}>,
): NextItemStatus | null {
	const nextItem = findNextSeriesItem(items);
	if (nextItem) {
		return isOwnedPurchaseStatus(nextItem.purchaseStatus)
			? NextItemStatus.PURCHASED
			: NextItemStatus.AVAILABLE;
	}

	// Mirrors inferSeriesStatus's own "every active item shares this status"
	// rule for WAITING_FOR_NEXT_RELEASE — not "some item somewhere has it",
	// which would wrongly win out over a different, current pause reason
	// (e.g. one item ON_HOLD, another still WAITING_FOR_NEXT_RELEASE).
	const activeItems = items.filter((item) => !isDoneStatus(item.status));
	const isWaitingForRelease =
		activeItems.length > 0 &&
		activeItems.every(
			(item) => item.status === MediaItemStatus.WAITING_FOR_NEXT_RELEASE,
		);
	return isWaitingForRelease ? NextItemStatus.WAITING_FOR_RELEASE : null;
}
