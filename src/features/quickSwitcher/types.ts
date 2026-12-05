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
