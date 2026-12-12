import { and, eq, ilike, inArray } from "drizzle-orm";

import { db } from "#/database/index";
import { creators, mediaItems, views } from "#/database/schema";
import { deriveCreatorRole } from "#/lib/creator";
import type { MediaItemType } from "#/lib/enums";
import { runItemQuery } from "#/lib/queries/itemQuery.server";
import { runSeriesQuery } from "#/lib/queries/seriesQuery.server";
import {
	DEFAULT_RESULT_LIMIT,
	EXPANDED_RESULT_LIMIT,
	type LibraryCreatorResult,
	type LibraryResult,
	type LibrarySeriesResult,
	type LibraryTitleResult,
	type LibraryViewResult,
	type SearchType,
} from "./types";

const PER_KIND_FETCH_LIMIT = 5;
const EXPANDED_PER_KIND_FETCH_LIMIT = 15;

type MatchTier = "exact" | "startsWith" | "contains";

const MATCH_TIER_RANK: Record<MatchTier, number> = {
	exact: 0,
	startsWith: 1,
	contains: 2,
};

const KIND_PRIORITY_RANK: Record<LibraryResult["kind"], number> = {
	title: 0,
	series: 1,
	creator: 2,
	view: 3,
};

function resolveDisplayName(result: LibraryResult): string {
	return result.kind === "title" ? result.title : result.name;
}

function scoreMatchTier(name: string, query: string): MatchTier {
	const normalizedName = name.toLowerCase();
	const normalizedQuery = query.toLowerCase();

	if (normalizedName === normalizedQuery) return "exact";
	if (normalizedName.startsWith(normalizedQuery)) return "startsWith";
	return "contains";
}

export function rankLibraryResults(
	results: LibraryResult[],
	query: string,
	limit: number = DEFAULT_RESULT_LIMIT,
): LibraryResult[] {
	const ranked = [...results].sort((a, b) => {
		const tierDifference =
			MATCH_TIER_RANK[scoreMatchTier(resolveDisplayName(a), query)] -
			MATCH_TIER_RANK[scoreMatchTier(resolveDisplayName(b), query)];
		if (tierDifference !== 0) return tierDifference;

		return KIND_PRIORITY_RANK[a.kind] - KIND_PRIORITY_RANK[b.kind];
	});

	return ranked.slice(0, limit);
}

async function searchTitles(
	query: string,
	userId: string,
	fetchLimit: number,
	type: SearchType,
): Promise<LibraryTitleResult[]> {
	const { items } = await runItemQuery(
		{ titleQuery: query, mediaTypes: type === "all" ? undefined : [type] },
		userId,
		0,
		undefined,
		fetchLimit,
	);

	return items.map((item) => ({
		kind: "title",
		id: item.id,
		title: item.title,
		type: item.type,
		status: item.status,
		coverImageUrl: item.coverImageUrl,
		creatorName: item.creatorName,
		releaseDate: item.releaseDate,
		seriesName: item.seriesName,
		seriesBookNumber: item.seriesBookNumber,
	}));
}

async function searchSeries(
	query: string,
	userId: string,
	fetchLimit: number,
	type: SearchType,
): Promise<LibrarySeriesResult[]> {
	const { items } = await runSeriesQuery(
		{ titleQuery: query, mediaTypes: type === "all" ? undefined : [type] },
		userId,
		0,
		fetchLimit,
	);

	return items.map((item) => ({
		kind: "series",
		id: item.id,
		name: item.name,
		type: item.type,
		status: item.status,
		creatorName: item.creatorName,
		itemCount: item.itemCount,
		finishedItemCount: item.finishedItemCount,
		coverItems: item.coverItems,
	}));
}

/**
 * deriveCreatorRole weighs roles by counting one MediaItemType per linked
 * item, so the matched creators' linked items are fetched as individual rows
 * rather than pre-aggregated counts.
 */
async function searchCreators(
	query: string,
	userId: string,
	fetchLimit: number,
): Promise<LibraryCreatorResult[]> {
	const matchingCreators = await db
		.select({ id: creators.id, name: creators.name })
		.from(creators)
		.where(and(eq(creators.userId, userId), ilike(creators.name, `%${query}%`)))
		.limit(fetchLimit);

	if (matchingCreators.length === 0) return [];

	const creatorIds = matchingCreators.map((creator) => creator.id);
	const linkedItems = await db
		.select({ creatorId: mediaItems.creatorId, type: mediaItems.type })
		.from(mediaItems)
		.where(
			and(
				eq(mediaItems.userId, userId),
				inArray(mediaItems.creatorId, creatorIds),
			),
		);

	const itemTypesByCreatorId = new Map<number, MediaItemType[]>();
	for (const { creatorId, type } of linkedItems) {
		if (creatorId === null) continue;
		const itemTypes = itemTypesByCreatorId.get(creatorId) ?? [];
		itemTypes.push(type);
		itemTypesByCreatorId.set(creatorId, itemTypes);
	}

	return matchingCreators.map((creator) => {
		const itemTypes = itemTypesByCreatorId.get(creator.id) ?? [];
		return {
			kind: "creator",
			id: creator.id,
			name: creator.name,
			role: deriveCreatorRole(itemTypes),
			itemCount: itemTypes.length,
		};
	});
}

async function searchViews(
	query: string,
	userId: string,
	fetchLimit: number,
): Promise<LibraryViewResult[]> {
	const matchingViews = await db
		.select({ id: views.id, name: views.name })
		.from(views)
		.where(and(eq(views.userId, userId), ilike(views.name, `%${query}%`)))
		.limit(fetchLimit);

	return matchingViews.map((view) => ({
		kind: "view",
		id: view.id,
		name: view.name,
	}));
}

function resolveSearchLimits(isExpanded: boolean): {
	fetchLimit: number;
	resultLimit: number;
} {
	return {
		fetchLimit: isExpanded
			? EXPANDED_PER_KIND_FETCH_LIMIT
			: PER_KIND_FETCH_LIMIT,
		resultLimit: isExpanded ? EXPANDED_RESULT_LIMIT : DEFAULT_RESULT_LIMIT,
	};
}

/**
 * Creators and saved views aren't typed by media type, so a specific type
 * filter excludes them entirely rather than showing them unfiltered.
 */
async function searchUntypedKinds(
	query: string,
	userId: string,
	fetchLimit: number,
	type: SearchType,
): Promise<{
	creatorResults: LibraryCreatorResult[];
	viewResults: LibraryViewResult[];
}> {
	if (type !== "all") return { creatorResults: [], viewResults: [] };

	const [creatorResults, viewResults] = await Promise.all([
		searchCreators(query, userId, fetchLimit),
		searchViews(query, userId, fetchLimit),
	]);
	return { creatorResults, viewResults };
}

export async function searchLibraryResults(
	query: string,
	userId: string,
	type: SearchType = "all",
	isExpanded = false,
): Promise<{ results: LibraryResult[]; hasMore: boolean }> {
	const trimmedQuery = query.trim();
	if (!trimmedQuery) return { results: [], hasMore: false };

	const { fetchLimit, resultLimit } = resolveSearchLimits(isExpanded);

	const [titles, series, { creatorResults, viewResults }] = await Promise.all([
		searchTitles(trimmedQuery, userId, fetchLimit, type),
		searchSeries(trimmedQuery, userId, fetchLimit, type),
		searchUntypedKinds(trimmedQuery, userId, fetchLimit, type),
	]);

	const combinedResults = [
		...titles,
		...series,
		...creatorResults,
		...viewResults,
	];

	return {
		results: rankLibraryResults(combinedResults, trimmedQuery, resultLimit),
		hasMore: combinedResults.length > resultLimit,
	};
}
