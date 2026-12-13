import type { SeriesMosaicCoverItem } from "#/components/SeriesCoverMosaic";
import type { SearchType } from "#/features/mediaItemSearch/types";
import type { CreatorRole } from "#/lib/creator";
import type { MediaItemStatus, MediaItemType } from "#/lib/enums";

export type { SearchType };

export type LibraryTitleResult = {
	kind: "title";
	id: number;
	title: string;
	type: MediaItemType;
	status: MediaItemStatus;
	coverImageUrl: string | null;
	creatorName: string | null;
	releaseDate: string | null;
	seriesName: string | null;
	seriesBookNumber: string | null;
};

export type LibraryCreatorResult = {
	kind: "creator";
	id: number;
	name: string;
	role: CreatorRole | null;
	itemCount: number;
};

export type LibrarySeriesResult = {
	kind: "series";
	id: number;
	name: string;
	type: MediaItemType;
	status: MediaItemStatus;
	creatorName: string | null;
	itemCount: number;
	finishedItemCount: number;
	coverItems: SeriesMosaicCoverItem[];
};

export type LibraryViewResult = {
	kind: "view";
	id: number;
	name: string;
};

export type LibraryResult =
	| LibraryTitleResult
	| LibraryCreatorResult
	| LibrarySeriesResult
	| LibraryViewResult;

export const DEFAULT_RESULT_LIMIT = 6;
export const EXPANDED_RESULT_LIMIT = 30;
