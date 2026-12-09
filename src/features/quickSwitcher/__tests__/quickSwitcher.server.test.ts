import { describe, expect, it } from "vitest";

import { MediaItemStatus, MediaItemType } from "#/lib/enums";
import { rankQuickSwitcherResults } from "../quickSwitcher.server";
import type { QuickSwitcherResult } from "../types";

const title: QuickSwitcherResult = {
	kind: "title",
	id: 1,
	title: "Severance",
	type: MediaItemType.TV_SHOW,
	status: MediaItemStatus.IN_PROGRESS,
	coverImageUrl: null,
};

const series: QuickSwitcherResult = {
	kind: "series",
	id: 2,
	name: "Severance",
	itemCount: 2,
	finishedItemCount: 1,
	coverItems: [],
};

const creator: QuickSwitcherResult = {
	kind: "creator",
	id: 3,
	name: "Severance",
	role: null,
	itemCount: 1,
};

describe("rankQuickSwitcherResults", () => {
	it("breaks a tie between equally-exact matches by kind priority, title first", () => {
		const ranked = rankQuickSwitcherResults([series, title], "severance");
		expect(ranked[0]).toBe(title);
		expect(ranked[1]).toBe(series);
	});

	it("ranks a better match tier above a worse one regardless of kind priority", () => {
		const startsWithTitle: QuickSwitcherResult = {
			...title,
			title: "Severance: The Lexington Letter",
		};

		const ranked = rankQuickSwitcherResults(
			[startsWithTitle, creator],
			"severance",
		);

		expect(ranked[0]).toBe(creator);
		expect(ranked[1]).toBe(startsWithTitle);
	});

	it("caps the ranked list at 6 total results", () => {
		const sevenContainsMatches: QuickSwitcherResult[] = Array.from(
			{ length: 7 },
			(_, index) => ({ ...title, id: index, title: "has severance in it" }),
		);

		const ranked = rankQuickSwitcherResults(sevenContainsMatches, "severance");

		expect(ranked).toHaveLength(6);
	});

	it("caps the ranked list at an explicit limit when given one", () => {
		const sevenContainsMatches: QuickSwitcherResult[] = Array.from(
			{ length: 7 },
			(_, index) => ({ ...title, id: index, title: "has severance in it" }),
		);

		const ranked = rankQuickSwitcherResults(
			sevenContainsMatches,
			"severance",
			7,
		);

		expect(ranked).toHaveLength(7);
	});
});
