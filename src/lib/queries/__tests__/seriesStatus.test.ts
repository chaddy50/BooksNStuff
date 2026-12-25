import { describe, expect, it } from "vitest";

import { MediaItemStatus, NextItemStatus, PurchaseStatus } from "#/lib/enums";
import {
	deriveNextItemStatus,
	findNextSeriesItem,
	inferSeriesStatus,
} from "#/lib/queries/seriesStatus";

// ---------------------------------------------------------------------------
// inferSeriesStatus
// ---------------------------------------------------------------------------

describe("inferSeriesStatus", () => {
	it("returns null for an empty statuses array", () => {
		expect(inferSeriesStatus([])).toBeNull();
	});

	it("returns IN_PROGRESS when any item is in progress", () => {
		expect(
			inferSeriesStatus([
				MediaItemStatus.IN_PROGRESS,
				MediaItemStatus.COMPLETED,
				MediaItemStatus.BACKLOG,
			]),
		).toBe(MediaItemStatus.IN_PROGRESS);
	});

	it("IN_PROGRESS takes priority over all other conditions", () => {
		// Even if all others are done, an in-progress item wins
		expect(
			inferSeriesStatus([
				MediaItemStatus.IN_PROGRESS,
				MediaItemStatus.COMPLETED,
				MediaItemStatus.DROPPED,
			]),
		).toBe(MediaItemStatus.IN_PROGRESS);
	});

	it("returns COMPLETED when every item is COMPLETED", () => {
		expect(
			inferSeriesStatus([MediaItemStatus.COMPLETED, MediaItemStatus.COMPLETED]),
		).toBe(MediaItemStatus.COMPLETED);
	});

	it("returns DROPPED when every item is DROPPED", () => {
		expect(
			inferSeriesStatus([MediaItemStatus.DROPPED, MediaItemStatus.DROPPED]),
		).toBe(MediaItemStatus.DROPPED);
	});

	it("returns DROPPED when remaining items are all DROPPED (some completed, rest dropped)", () => {
		expect(
			inferSeriesStatus([
				MediaItemStatus.COMPLETED,
				MediaItemStatus.DROPPED,
				MediaItemStatus.DROPPED,
			]),
		).toBe(MediaItemStatus.DROPPED);
	});

	it("returns WAITING_FOR_NEXT_RELEASE when all non-done items are waiting", () => {
		expect(
			inferSeriesStatus([
				MediaItemStatus.COMPLETED,
				MediaItemStatus.WAITING_FOR_NEXT_RELEASE,
				MediaItemStatus.WAITING_FOR_NEXT_RELEASE,
			]),
		).toBe(MediaItemStatus.WAITING_FOR_NEXT_RELEASE);
	});

	it("returns IN_PROGRESS when some items are done and remaining items are BACKLOG", () => {
		expect(
			inferSeriesStatus([MediaItemStatus.COMPLETED, MediaItemStatus.BACKLOG]),
		).toBe(MediaItemStatus.IN_PROGRESS);
	});

	it("returns ON_HOLD when any item is ON_HOLD and none are IN_PROGRESS", () => {
		expect(
			inferSeriesStatus([MediaItemStatus.ON_HOLD, MediaItemStatus.BACKLOG]),
		).toBe(MediaItemStatus.ON_HOLD);
	});

	it("returns ON_HOLD when completed items exist alongside an ON_HOLD item", () => {
		expect(
			inferSeriesStatus([MediaItemStatus.COMPLETED, MediaItemStatus.ON_HOLD]),
		).toBe(MediaItemStatus.ON_HOLD);
	});

	it("returns ON_HOLD when series has done items, an ON_HOLD item, and remaining BACKLOG items", () => {
		expect(
			inferSeriesStatus([
				MediaItemStatus.COMPLETED,
				MediaItemStatus.ON_HOLD,
				MediaItemStatus.BACKLOG,
			]),
		).toBe(MediaItemStatus.ON_HOLD);
	});

	it("returns IN_PROGRESS when any item is IN_PROGRESS even if another is ON_HOLD", () => {
		expect(
			inferSeriesStatus([MediaItemStatus.IN_PROGRESS, MediaItemStatus.ON_HOLD]),
		).toBe(MediaItemStatus.IN_PROGRESS);
	});

	it("returns null when all items are BACKLOG and no items are done yet", () => {
		expect(
			inferSeriesStatus([MediaItemStatus.BACKLOG, MediaItemStatus.BACKLOG]),
		).toBeNull();
	});

	it("preserves a currently ON_HOLD series instead of inferring IN_PROGRESS from done+BACKLOG items", () => {
		expect(
			inferSeriesStatus(
				[MediaItemStatus.COMPLETED, MediaItemStatus.BACKLOG],
				MediaItemStatus.ON_HOLD,
			),
		).toBe(MediaItemStatus.ON_HOLD);
	});

	it("auto-clears a currently WAITING_FOR_NEXT_RELEASE series to IN_PROGRESS once no item is actually waiting, from done+BACKLOG items", () => {
		expect(
			inferSeriesStatus(
				[MediaItemStatus.COMPLETED, MediaItemStatus.BACKLOG],
				MediaItemStatus.WAITING_FOR_NEXT_RELEASE,
			),
		).toBe(MediaItemStatus.IN_PROGRESS);
	});

	it("auto-clears a currently WAITING_FOR_NEXT_RELEASE series to BACKLOG once every item regresses to BACKLOG with nothing done", () => {
		expect(
			inferSeriesStatus(
				[MediaItemStatus.BACKLOG, MediaItemStatus.BACKLOG],
				MediaItemStatus.WAITING_FOR_NEXT_RELEASE,
			),
		).toBe(MediaItemStatus.BACKLOG);
	});

	it("still leaves a currently ON_HOLD series as-is when every item is BACKLOG and nothing is done — ON_HOLD stays sticky, unlike WAITING_FOR_NEXT_RELEASE", () => {
		expect(
			inferSeriesStatus(
				[MediaItemStatus.BACKLOG, MediaItemStatus.BACKLOG],
				MediaItemStatus.ON_HOLD,
			),
		).toBeNull();
	});

	it("still returns IN_PROGRESS from done+BACKLOG items when the series isn't currently paused", () => {
		expect(
			inferSeriesStatus(
				[MediaItemStatus.COMPLETED, MediaItemStatus.BACKLOG],
				MediaItemStatus.BACKLOG,
			),
		).toBe(MediaItemStatus.IN_PROGRESS);
	});

	it("still lets a genuinely IN_PROGRESS item override a currently ON_HOLD series", () => {
		expect(
			inferSeriesStatus(
				[MediaItemStatus.IN_PROGRESS, MediaItemStatus.COMPLETED],
				MediaItemStatus.ON_HOLD,
			),
		).toBe(MediaItemStatus.IN_PROGRESS);
	});
});

// ---------------------------------------------------------------------------
// findNextSeriesItem
// ---------------------------------------------------------------------------

function makeItem(
	id: number,
	status: MediaItemStatus,
): { id: number; status: MediaItemStatus; purchaseStatus: string } {
	return { id, status, purchaseStatus: PurchaseStatus.NOT_PURCHASED };
}

describe("findNextSeriesItem", () => {
	it("returns null for an empty list", () => {
		expect(findNextSeriesItem([])).toBeNull();
	});

	it("returns the first item when all items are BACKLOG (series not started)", () => {
		const items = [
			makeItem(1, MediaItemStatus.BACKLOG),
			makeItem(2, MediaItemStatus.BACKLOG),
			makeItem(3, MediaItemStatus.BACKLOG),
		];
		expect(findNextSeriesItem(items)).toMatchObject({ id: 1 });
	});

	it("returns null when all items are COMPLETED (no backlog items remain)", () => {
		const items = [
			makeItem(1, MediaItemStatus.COMPLETED),
			makeItem(2, MediaItemStatus.COMPLETED),
		];
		expect(findNextSeriesItem(items)).toBeNull();
	});

	it("returns null when all items are DROPPED", () => {
		const items = [
			makeItem(1, MediaItemStatus.DROPPED),
			makeItem(2, MediaItemStatus.DROPPED),
		];
		expect(findNextSeriesItem(items)).toBeNull();
	});

	it("returns the backlog item immediately after the last engaged item", () => {
		const items = [
			makeItem(1, MediaItemStatus.COMPLETED),
			makeItem(2, MediaItemStatus.BACKLOG),
		];
		expect(findNextSeriesItem(items)).toMatchObject({ id: 2 });
	});

	it("returns the first backlog after the last engaged when multiple engaged items precede it", () => {
		const items = [
			makeItem(1, MediaItemStatus.COMPLETED),
			makeItem(2, MediaItemStatus.IN_PROGRESS),
			makeItem(3, MediaItemStatus.BACKLOG),
			makeItem(4, MediaItemStatus.BACKLOG),
		];
		// Last engaged is item 2 (IN_PROGRESS); next backlog after it is item 3
		expect(findNextSeriesItem(items)).toMatchObject({ id: 3 });
	});

	it("skips backlog items that appear before the last engaged item", () => {
		const items = [
			makeItem(1, MediaItemStatus.BACKLOG), // before any engagement — should be skipped
			makeItem(2, MediaItemStatus.COMPLETED),
			makeItem(3, MediaItemStatus.BACKLOG), // correct "next" item
		];
		expect(findNextSeriesItem(items)).toMatchObject({ id: 3 });
	});
});

// ---------------------------------------------------------------------------
// deriveNextItemStatus
// ---------------------------------------------------------------------------

function makePurchasableItem(
	id: number,
	status: MediaItemStatus,
	purchaseStatus: PurchaseStatus,
): { id: number; status: MediaItemStatus; purchaseStatus: PurchaseStatus } {
	return { id, status, purchaseStatus };
}

describe("deriveNextItemStatus", () => {
	it("returns WAITING_FOR_RELEASE when no item is backlog but one is still waiting for release", () => {
		const items = [
			makePurchasableItem(
				1,
				MediaItemStatus.WAITING_FOR_NEXT_RELEASE,
				PurchaseStatus.PURCHASED,
			),
		];
		expect(deriveNextItemStatus(items)).toBe(
			NextItemStatus.WAITING_FOR_RELEASE,
		);
	});

	it("returns PURCHASED when the next item (per findNextSeriesItem) has been purchased, even if an unrelated item is also waiting for release", () => {
		// Regression: a stale series.status of WAITING_FOR_NEXT_RELEASE (left
		// behind once every item regresses to BACKLOG — see syncSeriesStatus)
		// must not override an actual purchased next item.
		const items = [
			makePurchasableItem(1, MediaItemStatus.BACKLOG, PurchaseStatus.PURCHASED),
		];
		expect(deriveNextItemStatus(items)).toBe(NextItemStatus.PURCHASED);
	});

	it("returns PURCHASED when the next item is free, which counts as ready like purchased", () => {
		const items = [
			makePurchasableItem(1, MediaItemStatus.BACKLOG, PurchaseStatus.FREE),
		];
		expect(deriveNextItemStatus(items)).toBe(NextItemStatus.PURCHASED);
	});

	it("returns AVAILABLE when the next item has not been purchased", () => {
		const items = [
			makePurchasableItem(
				1,
				MediaItemStatus.BACKLOG,
				PurchaseStatus.NOT_PURCHASED,
			),
		];
		expect(deriveNextItemStatus(items)).toBe(NextItemStatus.AVAILABLE);
	});

	it("returns AVAILABLE when the next item is only on a want-to-buy list", () => {
		const items = [
			makePurchasableItem(
				1,
				MediaItemStatus.BACKLOG,
				PurchaseStatus.WANT_TO_BUY,
			),
		];
		expect(deriveNextItemStatus(items)).toBe(NextItemStatus.AVAILABLE);
	});

	it("returns null when there is no next item and nothing is waiting for release", () => {
		const items = [
			makePurchasableItem(
				1,
				MediaItemStatus.COMPLETED,
				PurchaseStatus.PURCHASED,
			),
		];
		expect(deriveNextItemStatus(items)).toBeNull();
	});
});
