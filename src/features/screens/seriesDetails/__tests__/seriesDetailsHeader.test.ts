import { describe, expect, it } from "vitest";
import type {
	SeriesDetails,
	SeriesItem,
} from "#/features/screens/seriesDetails/seriesDetails";
import {
	getSeriesCaptionLabels,
	getSharedCreators,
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
		creators: [],
		rating: 0,
		completedAt: null,
		progressPercent: null,
		...overrides,
	} as SeriesItem;
}

const SANDERSON = { id: 7, name: "Brandon Sanderson" };
const FLETCHER = { id: 1, name: "John Fletcher" };
const SHAKESPEARE = { id: 2, name: "William Shakespeare" };

describe("getSharedCreators", () => {
	it("returns the shared creator when every item has the same single creator", () => {
		const items = [
			makeItem({ creators: [SANDERSON] }),
			makeItem({ id: 2, creators: [SANDERSON] }),
		];

		expect(getSharedCreators(items)).toEqual([SANDERSON]);
	});

	it("returns every creator shared by all items, in the first item's order", () => {
		const items = [
			makeItem({ creators: [FLETCHER, SHAKESPEARE] }),
			makeItem({ id: 2, creators: [FLETCHER, SHAKESPEARE] }),
			makeItem({ id: 3, creators: [FLETCHER, SHAKESPEARE] }),
		];

		expect(getSharedCreators(items)).toEqual([FLETCHER, SHAKESPEARE]);
	});

	it("returns only the creators present on every item, when one item has an extra", () => {
		const items = [
			makeItem({ creators: [FLETCHER, SHAKESPEARE] }),
			makeItem({ id: 2, creators: [FLETCHER] }),
		];

		expect(getSharedCreators(items)).toEqual([FLETCHER]);
	});

	it("returns an empty list when items have no overlapping creators", () => {
		const items = [
			makeItem({ creators: [SANDERSON] }),
			makeItem({ id: 2, creators: [FLETCHER] }),
		];

		expect(getSharedCreators(items)).toEqual([]);
	});

	it("returns an empty list when any item has no linked creator", () => {
		const items = [
			makeItem({ creators: [SANDERSON] }),
			makeItem({ id: 2, creators: [] }),
		];

		expect(getSharedCreators(items)).toEqual([]);
	});

	it("returns an empty list for an empty item list", () => {
		expect(getSharedCreators([])).toEqual([]);
	});

	it("returns the one linked creator for a single-item series", () => {
		expect(getSharedCreators([makeItem({ creators: [SANDERSON] })])).toEqual([
			SANDERSON,
		]);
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
			statusChangedAt: null,
			rating: 0,
			description: null,
			isOngoing: false,
			nextItemStatus: null,
			items: [],
			...overrides,
		} as SeriesDetails;
	}

	it("includes the next-item caption for the available status", () => {
		const seriesDetails = buildSeriesDetails({ nextItemStatus: "available" });

		expect(getSeriesCaptionLabels(seriesDetails, translate)).toEqual([
			"seriesDetails.nextItemAvailable",
		]);
	});

	it("uses the expected-release phrasing instead of the plain waiting caption, when a waiting item carries a date", () => {
		const seriesDetails = buildSeriesDetails({
			nextItemStatus: "waiting_for_release",
			items: [
				makeItem({
					status: MediaItemStatus.WAITING_FOR_NEXT_RELEASE,
					expectedReleaseDate: "2027-06-01",
				}),
			],
		});

		const expectedCaption = translate("seriesDetails.nextItemReleases", {
			date: "Jun 01, 2027",
		});
		expect(getSeriesCaptionLabels(seriesDetails, translate)).toEqual([
			expectedCaption,
		]);
	});

	it("uses the soonest expected release date when several waiting items carry one", () => {
		const seriesDetails = buildSeriesDetails({
			nextItemStatus: "waiting_for_release",
			items: [
				makeItem({
					id: 1,
					status: MediaItemStatus.WAITING_FOR_NEXT_RELEASE,
					expectedReleaseDate: "2027-09-01",
				}),
				makeItem({
					id: 2,
					status: MediaItemStatus.WAITING_FOR_NEXT_RELEASE,
					expectedReleaseDate: "2027-06-01",
				}),
			],
		});

		const expectedCaption = translate("seriesDetails.nextItemReleases", {
			date: "Jun 01, 2027",
		});
		expect(getSeriesCaptionLabels(seriesDetails, translate)).toEqual([
			expectedCaption,
		]);
	});

	it("falls back to the plain waiting caption when waiting for release but no waiting item carries a date", () => {
		const seriesDetails = buildSeriesDetails({
			nextItemStatus: "waiting_for_release",
			items: [
				makeItem({
					status: MediaItemStatus.WAITING_FOR_NEXT_RELEASE,
					expectedReleaseDate: null,
				}),
			],
		});

		expect(getSeriesCaptionLabels(seriesDetails, translate)).toEqual([
			"seriesDetails.nextItemNotYetReleased",
		]);
	});

	it("never appends a date for the purchased/available next-item statuses, even if an item happens to carry one", () => {
		const seriesDetails = buildSeriesDetails({
			nextItemStatus: "purchased",
			items: [
				makeItem({
					status: MediaItemStatus.WAITING_FOR_NEXT_RELEASE,
					expectedReleaseDate: "2027-06-01",
				}),
			],
		});

		expect(getSeriesCaptionLabels(seriesDetails, translate)).toEqual([
			"seriesDetails.nextItemPurchased",
		]);
	});

	it("omits the next-item caption entirely when there is no next item status", () => {
		const seriesDetails = buildSeriesDetails({ nextItemStatus: null });

		expect(getSeriesCaptionLabels(seriesDetails, translate)).toEqual([]);
	});

	it("includes the completed-date caption when every item is completed and status isn't waiting-for-next-release", () => {
		const seriesDetails = buildSeriesDetails({
			status: MediaItemStatus.COMPLETED,
			isOngoing: true,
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
			isOngoing: false,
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
			isOngoing: true,
			nextItemStatus: "available",
			items: [
				makeItem({
					status: MediaItemStatus.COMPLETED,
					completedAt: "2026-01-15",
				}),
			],
		});

		expect(getSeriesCaptionLabels(seriesDetails, translate)).toEqual([
			"seriesDetails.nextItemAvailable",
			'seriesDetails.completedOn:{"date":"Jan 15, 2026"}',
		]);
	});

	it("returns an empty list when no item is completed", () => {
		const seriesDetails = buildSeriesDetails({
			status: MediaItemStatus.COMPLETED,
			isOngoing: true,
			items: [
				makeItem({ status: MediaItemStatus.COMPLETED, completedAt: null }),
			],
		});

		expect(getSeriesCaptionLabels(seriesDetails, translate)).toEqual([]);
	});

	it("includes the dropped-date caption when the series itself is Dropped", () => {
		const seriesDetails = buildSeriesDetails({
			status: MediaItemStatus.DROPPED,
			statusChangedAt: "2026-04-01",
		});

		expect(getSeriesCaptionLabels(seriesDetails, translate)).toEqual([
			'seriesDetails.droppedOn:{"date":"Apr 01, 2026"}',
		]);
	});

	it("omits the dropped-date caption when the series is Dropped but has no stamped date", () => {
		const seriesDetails = buildSeriesDetails({
			status: MediaItemStatus.DROPPED,
			statusChangedAt: null,
		});

		expect(getSeriesCaptionLabels(seriesDetails, translate)).toEqual([]);
	});

	it("omits the dropped-date caption when the series isn't Dropped", () => {
		const seriesDetails = buildSeriesDetails({
			status: MediaItemStatus.IN_PROGRESS,
			statusChangedAt: "2026-04-01",
		});

		expect(getSeriesCaptionLabels(seriesDetails, translate)).toEqual([]);
	});
});
