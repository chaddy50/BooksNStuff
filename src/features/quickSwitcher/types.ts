import type { SeriesMosaicCoverItem } from "#/components/SeriesCoverMosaic";
import type { CreatorRole } from "#/lib/creator";
import type { MediaItemStatus, MediaItemType } from "#/lib/enums";

export type TitleQuickSwitcherResult = {
	kind: "title";
	id: number;
	title: string;
	type: MediaItemType;
	status: MediaItemStatus;
	coverImageUrl: string | null;
};

export type CreatorQuickSwitcherResult = {
	kind: "creator";
	id: number;
	name: string;
	role: CreatorRole | null;
	itemCount: number;
};

export type SeriesQuickSwitcherResult = {
	kind: "series";
	id: number;
	name: string;
	itemCount: number;
	finishedItemCount: number;
	coverItems: SeriesMosaicCoverItem[];
};

export type ViewQuickSwitcherResult = {
	kind: "view";
	id: number;
	name: string;
};

export type QuickSwitcherResult =
	| TitleQuickSwitcherResult
	| CreatorQuickSwitcherResult
	| SeriesQuickSwitcherResult
	| ViewQuickSwitcherResult;

export const DEFAULT_RESULT_LIMIT = 6;
export const EXPANDED_RESULT_LIMIT = 30;
