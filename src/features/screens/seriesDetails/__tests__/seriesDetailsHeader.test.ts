import { describe, expect, it } from "vitest";
import type {
	SeriesDetails,
	SeriesItem,
} from "#/features/screens/seriesDetails/seriesDetails";
import {
	getCoverImageUrls,
	getSeriesCaptionLabels,
	getSharedCreator,
	shouldShowNextItemCaption,
} from "#/features/screens/seriesDetails/seriesDetailsHeader";
import { MediaItemStatus, MediaItemType, PurchaseStatus } from "#/lib/enums";

const translate = (key: string, options?: Record<string, unknown>) =>
	options ? `${key}:${JSON.stringify(options)}` : key;

function makeItem(overrides: Partial<SeriesItem> = {}): SeriesItem {
	return {
		id: 1,
		status: MediaItemStatus.BACKLOG,
		purchaseStatus: PurchaseStatus.NOT_PURCHASED,
		expectedReleaseDate: null,
		title: "Item",
		type: MediaItemType.BOOK,
		coverImageUrl: null,
		metadata: {},
		creatorId: null,
		creatorName: null,
		rating: 0,
		completedAt: null,
		progressPercent: null,
		...overrides,
	} as SeriesItem;
}

describe("getSharedCreator", () => {
	it("returns the shared creator when every item has the same creator", () => {
		const items = [
			makeItem({ creatorId: 7, creatorName: "Brandon Sanderson" }),
			makeItem({ id: 2, creatorId: 7, creatorName: "Brandon Sanderson" }),
		];

		expect(getSharedCreator(items)).toEqual({
			id: 7,
			name: "Brandon Sanderson",
		});
	});

	it("returns null when items have different creators", () => {
		const items = [
			makeItem({ creatorId: 7, creatorName: "Brandon Sanderson" }),
			makeItem({ id: 2, creatorId: 8, creatorName: "Someone Else" }),
		];

		expect(getSharedCreator(items)).toBeNull();
	});

	it("returns null when any item has no creator", () => {
		const items = [
			makeItem({ creatorId: 7, creatorName: "Brandon Sanderson" }),
			makeItem({ id: 2, creatorId: null, creatorName: null }),
		];

		expect(getSharedCreator(items)).toBeNull();
	});

	it("returns null for an empty item list", () => {
		expect(getSharedCreator([])).toBeNull();
	});
});

describe("getCoverImageUrls", () => {
	it("returns at most 4 cover urls, preserving item order", () => {
		const items = [
			makeItem({ id: 1, coverImageUrl: "a.jpg" }),
			makeItem({ id: 2, coverImageUrl: "b.jpg" }),
			makeItem({ id: 3, coverImageUrl: "c.jpg" }),
			makeItem({ id: 4, coverImageUrl: "d.jpg" }),
			makeItem({ id: 5, coverImageUrl: "e.jpg" }),
		];

		expect(getCoverImageUrls(items)).toEqual([
			"a.jpg",
			"b.jpg",
			"c.jpg",
			"d.jpg",
		]);
	});

	it("includes null for items with no cover", () => {
		const items = [
			makeItem({ id: 1, coverImageUrl: null }),
			makeItem({ id: 2, coverImageUrl: "b.jpg" }),
		];

		expect(getCoverImageUrls(items)).toEqual([null, "b.jpg"]);
	});
});

describe("shouldShowNextItemCaption", () => {
	it("is true when not every item is completed/dropped", () => {
		const items = [makeItem({ status: MediaItemStatus.IN_PROGRESS })];

		expect(shouldShowNextItemCaption(items, true)).toBe(true);
	});

	it("is true when every item is completed/dropped but the series isn't marked complete", () => {
		const items = [makeItem({ status: MediaItemStatus.COMPLETED })];

		expect(shouldShowNextItemCaption(items, false)).toBe(true);
	});

	it("is false when every item is completed/dropped and the series is complete", () => {
		const items = [
			makeItem({ status: MediaItemStatus.COMPLETED }),
			makeItem({ id: 2, status: MediaItemStatus.DROPPED }),
		];

		expect(shouldShowNextItemCaption(items, true)).toBe(false);
	});
});

describe("getSeriesCaptionLabels", () => {
	function buildSeriesDetails(
		overrides: Partial<SeriesDetails> = {},
	): SeriesDetails {
		return {
			id: 1,
			name: "The Expanse",
			type: MediaItemType.BOOK,
			status: MediaItemStatus.BACKLOG,
			rating: 0,
			description: null,
			isComplete: false,
			nextItemStatus: null,
			items: [],
			...overrides,
		} as SeriesDetails;
	}

	it("includes the next-item caption with the translated status when a next item status is set", () => {
		const seriesDetails = buildSeriesDetails({ nextItemStatus: "available" });

		expect(getSeriesCaptionLabels(seriesDetails, translate)).toEqual([
			'seriesDetails.nextItemCaption:{"status":"nextItemStatus.available"}',
		]);
	});

	it("omits the next-item caption entirely when there is no next item status", () => {
		const seriesDetails = buildSeriesDetails({ nextItemStatus: null });

		expect(getSeriesCaptionLabels(seriesDetails, translate)).toEqual([]);
	});

	it("includes the completed-date caption when every item is completed and status isn't waiting-for-next-release", () => {
		const seriesDetails = buildSeriesDetails({
			status: MediaItemStatus.COMPLETED,
			isComplete: true,
			items: [
				makeItem({
					status: MediaItemStatus.COMPLETED,
					completedAt: "2026-01-15",
				}),
			],
		});

		expect(getSeriesCaptionLabels(seriesDetails, translate)).toEqual([
			'seriesDetails.completedOn:{"date":"Jan 15, 2026"}',
		]);
	});

	it("omits the completed-date caption when status is waiting-for-next-release", () => {
		const seriesDetails = buildSeriesDetails({
			status: MediaItemStatus.WAITING_FOR_NEXT_RELEASE,
			isComplete: false,
			items: [
				makeItem({
					status: MediaItemStatus.COMPLETED,
					completedAt: "2026-01-15",
				}),
			],
		});

		expect(getSeriesCaptionLabels(seriesDetails, translate)).toEqual([]);
	});

	it("includes both captions, next-item first, when both apply", () => {
		const seriesDetails = buildSeriesDetails({
			status: MediaItemStatus.COMPLETED,
			isComplete: true,
			nextItemStatus: "available",
			items: [
				makeItem({
					status: MediaItemStatus.COMPLETED,
					completedAt: "2026-01-15",
				}),
			],
		});

		expect(getSeriesCaptionLabels(seriesDetails, translate)).toEqual([
			'seriesDetails.nextItemCaption:{"status":"nextItemStatus.available"}',
			'seriesDetails.completedOn:{"date":"Jan 15, 2026"}',
		]);
	});

	it("returns an empty list when no item is completed", () => {
		const seriesDetails = buildSeriesDetails({
			status: MediaItemStatus.COMPLETED,
			isComplete: true,
			items: [
				makeItem({ status: MediaItemStatus.COMPLETED, completedAt: null }),
			],
		});

		expect(getSeriesCaptionLabels(seriesDetails, translate)).toEqual([]);
	});
});
