import { and, eq, inArray } from "drizzle-orm";

import { db } from "#/database/index";
import { mediaItems, series } from "#/database/schema";
import * as hardcover from "#/features/mediaItemSearch/api/hardcover";
import * as igdb from "#/features/mediaItemSearch/api/igdb";
import * as itunes from "#/features/mediaItemSearch/api/itunes";
import * as tmdb from "#/features/mediaItemSearch/api/tmdb";
import type { ExternalSearchResult } from "#/features/mediaItemSearch/api/types";
import { findOrCreateCreator } from "#/features/screens/creatorDetails/creatorDetails.server";
import { resolveCreatorNames } from "#/lib/creator";
import { MediaItemStatus, MediaItemType, PurchaseStatus } from "#/lib/enums";
import { syncMediaItemCreators } from "#/lib/queries/mediaItemCreatorsQuery.server";
import { syncSeriesStatus } from "#/lib/queries/seriesQuery.server";

/**
 * Flattens settled API call results, silently dropping any that rejected.
 * This ensures a single failing external API does not suppress results from
 * the others.
 */
export function collectApiResults(
	settled: PromiseSettledResult<ExternalSearchResult[]>[],
): ExternalSearchResult[] {
	return settled.flatMap((result) =>
		result.status === "fulfilled" ? result.value : [],
	);
}

/**
 * Drops any external search result already in the user's library — it's
 * already shown in the library section of the search-and-add dialog, so
 * showing it again here as an add candidate would be redundant.
 */
export function excludeLibraryItems(
	results: ExternalSearchResult[],
	existingItems: Array<{
		id: number;
		externalId: string;
		externalSource: string;
		status: MediaItemStatus;
	}>,
): ExternalSearchResult[] {
	const existingKeys = new Set(
		existingItems.map((item) => `${item.externalId}:${item.externalSource}`),
	);

	return results.filter(
		(result) =>
			!existingKeys.has(`${result.externalId}:${result.externalSource}`),
	);
}

// skipcq: JS-R1005 - pre-existing complexity from dispatching to four external APIs by type, unrelated to this PR's change to this file
export async function performMediaSearch(
	userId: string,
	query: string,
	type: "all" | MediaItemType,
): Promise<ExternalSearchResult[]> {
	// Call relevant external APIs in parallel
	const apiCalls: Promise<ExternalSearchResult[]>[] = [];

	if (type === MediaItemType.BOOK || type === "all") {
		apiCalls.push(hardcover.search(query));
	}
	if (type === MediaItemType.MOVIE || type === "all") {
		apiCalls.push(
			tmdb.search(query, type === "all" ? "all" : MediaItemType.MOVIE),
		);
	} else if (type === MediaItemType.TV_SHOW) {
		apiCalls.push(tmdb.search(query, MediaItemType.TV_SHOW));
	}
	if (type === MediaItemType.VIDEO_GAME || type === "all") {
		apiCalls.push(igdb.search(query));
	}
	if (type === MediaItemType.PODCAST || type === "all") {
		apiCalls.push(itunes.searchPodcasts(query));
	}

	const resultArrays = await Promise.allSettled(apiCalls);
	const externalResults = collectApiResults(resultArrays);

	if (externalResults.length === 0) return [];

	// Check which results are already in this user's library
	const externalIds = externalResults.map((r) => r.externalId);
	const existingItems = await db
		.select({
			id: mediaItems.id,
			externalId: mediaItems.externalId,
			externalSource: mediaItems.externalSource,
			status: mediaItems.status,
		})
		.from(mediaItems)
		.where(
			and(
				eq(mediaItems.userId, userId),
				inArray(mediaItems.externalId, externalIds),
			),
		);

	return excludeLibraryItems(externalResults, existingItems);
}

export type AddToLibraryInput = {
	externalId: string;
	externalSource: string;
	type: MediaItemType;
	title: string;
	description?: string;
	coverImageUrl?: string;
	releaseDate?: string;
	metadata: Record<string, unknown>;
};

function resolveSeriesIdForNewItem(
	metadata: Record<string, unknown>,
	type: MediaItemType,
	externalSource: string,
	userId: string,
): Promise<number | null> {
	const seriesName =
		typeof metadata.series === "string" ? metadata.series : null;
	if (!seriesName) return Promise.resolve(null);
	return findOrCreateSeriesForItem(seriesName, type, externalSource, userId);
}

/** Creates (or finds) one creator per author and returns their ids in credited order. */
async function resolveCreatorIdsForNewItem(
	type: MediaItemType,
	metadata: Record<string, unknown>,
	externalSource: string,
	userId: string,
): Promise<number[]> {
	const creatorNames = resolveCreatorNames(type, metadata);
	const creatorIds: number[] = [];
	for (const name of creatorNames) {
		const biography = await resolveCreatorBiography(
			name,
			externalSource,
			metadata,
		);
		creatorIds.push(await findOrCreateCreator(name, userId, biography));
	}
	return creatorIds;
}

/** A single optional creator id, as the one-or-zero-element list `syncMediaItemCreators` expects. */
function toCreatorIdList(creatorId: number | null): number[] {
	return creatorId ? [creatorId] : [];
}

async function backfillExistingItem(
	existingItem: {
		id: number;
		seriesId: number | null;
		creatorId: number | null;
	},
	seriesId: number | null,
	creatorIds: number[],
	userId: string,
): Promise<void> {
	const primaryCreatorId = creatorIds[0] ?? null;
	const { backfilledSeriesId, backfilledCreatorId } =
		await backfillMissingRelations(
			existingItem.id,
			existingItem.seriesId,
			existingItem.creatorId,
			seriesId,
			primaryCreatorId,
		);
	if (backfilledSeriesId) {
		await syncSeriesStatus(backfilledSeriesId, userId);
	}
	if (backfilledCreatorId) {
		await syncMediaItemCreators(existingItem.id, creatorIds);
	}
}

export async function handleAddToLibrary(
	data: AddToLibraryInput,
	userId: string,
): Promise<{ mediaItemId: number }> {
	const metadata = await enrichTmdbMetadata(
		data.externalId,
		data.externalSource,
		data.type,
		data.metadata,
	);

	const seriesId = await resolveSeriesIdForNewItem(
		metadata,
		data.type,
		data.externalSource,
		userId,
	);
	const creatorIds = await resolveCreatorIdsForNewItem(
		data.type,
		metadata,
		data.externalSource,
		userId,
	);
	const primaryCreatorId = creatorIds[0] ?? null;

	const [existingItem] = await db
		.select({
			id: mediaItems.id,
			seriesId: mediaItems.seriesId,
			creatorId: mediaItems.creatorId,
		})
		.from(mediaItems)
		.where(
			and(
				eq(mediaItems.userId, userId),
				eq(mediaItems.externalId, data.externalId),
				eq(mediaItems.externalSource, data.externalSource),
			),
		);

	if (existingItem) {
		await backfillExistingItem(existingItem, seriesId, creatorIds, userId);
		return { mediaItemId: existingItem.id };
	}

	const mediaItemId = await insertLibraryEntry(
		userId,
		buildItemMetadataValues(data, metadata),
		seriesId,
		primaryCreatorId,
	);
	await syncMediaItemCreators(mediaItemId, creatorIds);
	if (seriesId) {
		await syncSeriesStatus(seriesId, userId);
	}
	return { mediaItemId };
}

function buildItemMetadataValues(
	data: AddToLibraryInput,
	metadata: Record<string, unknown>,
): ItemMetadataValues {
	return {
		type: data.type,
		title: data.title,
		description: data.description ?? null,
		coverImageUrl: data.coverImageUrl ?? null,
		releaseDate: data.releaseDate ?? null,
		externalId: data.externalId,
		externalSource: data.externalSource,
		metadata,
	};
}

export type PodcastArcMetadata = {
	creator?: string;
	genres?: string[];
	feedUrl?: string;
	episodeNumbers?: number[];
	episodeTitles?: string[];
	episodeGuids?: string[];
	totalDuration?: number;
	firstPublishedAt?: string;
	lastPublishedAt?: string;
};

export type AddPodcastArcInput = {
	podcastTitle: string;
	podcastCoverImageUrl?: string;
	arcTitle: string;
	arcMetadata: PodcastArcMetadata;
	status: MediaItemStatus;
};

async function resolvePodcastSeriesId(
	podcastTitle: string,
	userId: string,
): Promise<number> {
	const [existingSeries] = await db
		.select({ id: series.id })
		.from(series)
		.where(
			and(
				eq(series.name, podcastTitle),
				eq(series.type, MediaItemType.PODCAST),
				eq(series.userId, userId),
			),
		);

	if (existingSeries) {
		return existingSeries.id;
	}

	const [newSeries] = await db
		.insert(series)
		.values({
			userId,
			name: podcastTitle,
			type: MediaItemType.PODCAST,
		})
		.returning({ id: series.id });
	if (!newSeries) throw new Error("Failed to create podcast series");
	return newSeries.id;
}

/** Looks up the podcast's series row without creating one. */
async function findPodcastSeriesId(
	podcastTitle: string,
	userId: string,
): Promise<number | null> {
	const [existingSeries] = await db
		.select({ id: series.id })
		.from(series)
		.where(
			and(
				eq(series.name, podcastTitle),
				eq(series.type, MediaItemType.PODCAST),
				eq(series.userId, userId),
			),
		);
	return existingSeries?.id ?? null;
}

async function resolvePodcastArcCreatorId(
	creator: string | undefined,
	feedUrl: string | undefined,
	userId: string,
): Promise<number | null> {
	if (!creator) return null;

	let biography: string | null = null;
	if (feedUrl) {
		const channelInfo = await itunes.fetchPodcastChannelInfo(feedUrl);
		biography = channelInfo?.description ?? null;
	}
	return findOrCreateCreator(creator, userId, biography);
}

// Compute a deterministic externalId so that re-adding the same arc is idempotent.
// Primary key: sorted episode GUIDs (stable regardless of arc title).
// Fallback: podcastTitle + arcTitle when GUIDs are not available.
function computePodcastArcExternalId(
	podcastTitle: string,
	arcTitle: string,
	episodeGuids: string[] | undefined,
): string {
	return episodeGuids?.length
		? `itunes-arc-guids:${[...episodeGuids].sort().join(",")}`
		: `itunes-arc:${podcastTitle}:${arcTitle}`;
}

export async function handleAddPodcastArc(
	data: AddPodcastArcInput,
	userId: string,
): Promise<{ mediaItemId: number }> {
	const seriesId = await resolvePodcastSeriesId(data.podcastTitle, userId);
	const arcCreatorId = await resolvePodcastArcCreatorId(
		data.arcMetadata.creator,
		data.arcMetadata.feedUrl,
		userId,
	);

	const externalId = computePodcastArcExternalId(
		data.podcastTitle,
		data.arcTitle,
		data.arcMetadata.episodeGuids,
	);

	// Return early if the user already has this arc in their library
	const [existingItem] = await db
		.select({ id: mediaItems.id })
		.from(mediaItems)
		.where(
			and(
				eq(mediaItems.userId, userId),
				eq(mediaItems.externalId, externalId),
				eq(mediaItems.externalSource, "itunes"),
			),
		);

	if (existingItem) {
		return { mediaItemId: existingItem.id };
	}

	const mediaItemId = await insertLibraryEntry(
		userId,
		{
			type: MediaItemType.PODCAST,
			title: data.arcTitle,
			description: null,
			coverImageUrl: data.podcastCoverImageUrl ?? null,
			releaseDate: data.arcMetadata.firstPublishedAt ?? null,
			externalId,
			externalSource: "itunes",
			metadata: data.arcMetadata,
		},
		seriesId,
		arcCreatorId,
		data.status,
	);
	await syncMediaItemCreators(mediaItemId, toCreatorIdList(arcCreatorId));
	await syncSeriesStatus(seriesId, userId);
	return { mediaItemId };
}

export type ExistingPodcastArc = {
	mediaItemId: number;
	arcTitle: string;
	episodeNumbers: number[];
	episodeTitles: string[];
};

function lowestEpisodeNumber(arc: ExistingPodcastArc): number {
	return arc.episodeNumbers.length > 0
		? Math.min(...arc.episodeNumbers)
		: Number.POSITIVE_INFINITY;
}

export async function handleGetExistingPodcastArcs(
	podcastTitle: string,
	userId: string,
): Promise<ExistingPodcastArc[]> {
	const seriesId = await findPodcastSeriesId(podcastTitle, userId);
	if (!seriesId) return [];

	const arcRows = await db
		.select({
			id: mediaItems.id,
			title: mediaItems.title,
			metadata: mediaItems.metadata,
		})
		.from(mediaItems)
		.where(
			and(
				eq(mediaItems.seriesId, seriesId),
				eq(mediaItems.userId, userId),
				eq(mediaItems.type, MediaItemType.PODCAST),
			),
		);

	const arcs = arcRows.map((row) => {
		const metadata = row.metadata as PodcastArcMetadata | null;
		return {
			mediaItemId: row.id,
			arcTitle: row.title,
			episodeNumbers: metadata?.episodeNumbers ?? [],
			episodeTitles: metadata?.episodeTitles ?? [],
		};
	});

	return arcs.sort(
		(arcA, arcB) => lowestEpisodeNumber(arcA) - lowestEpisodeNumber(arcB),
	);
}

export type AddPodcastArcsInput = {
	podcastTitle: string;
	podcastCoverImageUrl?: string;
	creator?: string;
	genres?: string[];
	feedUrl?: string;
	arcs: Array<{
		arcTitle: string;
		episodeGuids: string[];
		episodeNumbers?: number[];
		episodeTitles?: string[];
		totalDuration?: number;
		firstPublishedAt?: string;
		lastPublishedAt?: string;
	}>;
};

export async function handleAddPodcastArcs(
	data: AddPodcastArcsInput,
	userId: string,
): Promise<{ seriesId: number; mediaItemIds: number[] }> {
	const seriesId = await resolvePodcastSeriesId(data.podcastTitle, userId);
	const creatorId = await resolvePodcastArcCreatorId(
		data.creator,
		data.feedUrl,
		userId,
	);

	const mediaItemIds = await db.transaction(async (tx) => {
		const ids: number[] = [];
		for (const arc of data.arcs) {
			const arcMetadata: PodcastArcMetadata = {
				creator: data.creator,
				genres: data.genres,
				feedUrl: data.feedUrl,
				episodeNumbers: arc.episodeNumbers,
				episodeTitles: arc.episodeTitles,
				episodeGuids: arc.episodeGuids,
				totalDuration: arc.totalDuration,
				firstPublishedAt: arc.firstPublishedAt,
				lastPublishedAt: arc.lastPublishedAt,
			};
			const externalId = computePodcastArcExternalId(
				data.podcastTitle,
				arc.arcTitle,
				arc.episodeGuids,
			);
			const mediaItemId = await insertLibraryEntry(
				userId,
				{
					type: MediaItemType.PODCAST,
					title: arc.arcTitle,
					description: null,
					coverImageUrl: data.podcastCoverImageUrl ?? null,
					releaseDate: arc.firstPublishedAt ?? null,
					externalId,
					externalSource: "itunes",
					metadata: arcMetadata,
				},
				seriesId,
				creatorId,
				MediaItemStatus.BACKLOG,
				tx,
			);
			ids.push(mediaItemId);
		}
		return ids;
	});

	for (const mediaItemId of mediaItemIds) {
		await syncMediaItemCreators(mediaItemId, toCreatorIdList(creatorId));
	}
	await syncSeriesStatus(seriesId, userId);
	return { seriesId, mediaItemIds };
}

export type CreateCustomItemInput = {
	type: MediaItemType;
	title: string;
	description?: string;
	coverImageUrl?: string;
	releaseDate?: string;
	metadata: Record<string, unknown>;
};

export async function handleCreateCustomItem(
	data: CreateCustomItemInput,
	userId: string,
): Promise<{ mediaItemId: number }> {
	const mediaItemId = await insertLibraryEntry(
		userId,
		{
			type: data.type,
			title: data.title,
			description: data.description ?? null,
			coverImageUrl: data.coverImageUrl ?? null,
			releaseDate: data.releaseDate ?? null,
			// A fresh UUID per custom item, so two users' custom items never collide
			// on the (userId, externalId, externalSource) unique index.
			externalId: crypto.randomUUID(),
			externalSource: "custom",
			metadata: data.metadata,
		},
		null,
		null,
	);
	await syncMediaItemCreators(mediaItemId, []);
	return { mediaItemId };
}

// ---- Private helpers

export async function enrichTmdbMetadata(
	externalId: string,
	externalSource: string,
	type: MediaItemType,
	metadata: Record<string, unknown>,
): Promise<Record<string, unknown>> {
	if (externalSource === "tmdb" && type === MediaItemType.MOVIE) {
		const details = await tmdb.fetchMovieDetails(externalId);
		return { ...metadata, ...details };
	}
	if (externalSource === "tmdb" && type === MediaItemType.TV_SHOW) {
		const details = await tmdb.fetchTvShowDetails(externalId);
		return { ...metadata, ...details };
	}
	return metadata;
}

async function findOrCreateSeriesForItem(
	seriesName: string,
	type: MediaItemType,
	externalSource: string,
	userId: string,
): Promise<number> {
	const [existingSeries] = await db
		.select({ id: series.id })
		.from(series)
		.where(
			and(
				eq(series.name, seriesName),
				eq(series.type, type),
				eq(series.userId, userId),
			),
		);
	if (existingSeries) {
		return existingSeries.id;
	}

	const seriesInfo =
		externalSource === "hardcover"
			? await hardcover.fetchSeriesInfo(seriesName)
			: null;

	const [newSeries] = await db
		.insert(series)
		.values({
			userId,
			name: seriesName,
			type,
			description: seriesInfo?.description ?? null,
		})
		.returning({ id: series.id });
	if (!newSeries) throw new Error("Failed to create series");
	return newSeries.id;
}

// skipcq: JS-R1005 - pre-existing complexity from branching per external source's own bio-fetch shape, unrelated to this PR's change to this file
export async function resolveCreatorBiography(
	creatorName: string,
	externalSource: string,
	metadata: Record<string, unknown>,
): Promise<string | null> {
	if (externalSource === "hardcover") {
		const bioResult = await hardcover.fetchCreatorBio(creatorName);
		return bioResult?.biography ?? null;
	}
	if (externalSource === "tmdb") {
		const bioResult = await tmdb.fetchCreatorBio(creatorName);
		return bioResult?.biography ?? null;
	}
	if (externalSource === "igdb") {
		const biography =
			typeof metadata.developerBio === "string" ? metadata.developerBio : null;
		// Strip transient developerBio so it is not persisted in metadata
		delete metadata.developerBio;
		return biography;
	}
	if (externalSource === "itunes" && typeof metadata.feedUrl === "string") {
		const channelInfo = await itunes.fetchPodcastChannelInfo(metadata.feedUrl);
		return channelInfo?.description ?? null;
	}
	return null;
}

/** A newly-resolved id only backfills a relation the item doesn't already have. */
function resolveBackfilledId(
	existingId: number | null,
	newId: number | null,
): number | null {
	if (existingId) return null;
	return newId;
}

async function backfillMissingRelations(
	itemId: number,
	existingSeriesId: number | null,
	existingCreatorId: number | null,
	newSeriesId: number | null,
	newCreatorId: number | null,
): Promise<{
	backfilledSeriesId: number | null;
	backfilledCreatorId: number | null;
}> {
	const backfilledSeriesId = resolveBackfilledId(existingSeriesId, newSeriesId);
	const backfilledCreatorId = resolveBackfilledId(
		existingCreatorId,
		newCreatorId,
	);

	const updates: Record<string, unknown> = {};
	if (backfilledSeriesId) updates.seriesId = backfilledSeriesId;
	if (backfilledCreatorId) updates.creatorId = backfilledCreatorId;

	if (Object.keys(updates).length > 0) {
		await db.update(mediaItems).set(updates).where(eq(mediaItems.id, itemId));
	}
	return { backfilledSeriesId, backfilledCreatorId };
}

/** The item's descriptive half, as seeded from an external API. */
type ItemMetadataValues = {
	type: MediaItemType;
	title: string;
	description: string | null;
	coverImageUrl: string | null;
	releaseDate: string | null;
	externalId: string;
	externalSource: string;
	metadata: Record<string, unknown>;
};

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

async function insertLibraryEntry(
	userId: string,
	values: ItemMetadataValues,
	seriesId: number | null,
	creatorId: number | null,
	status: MediaItemStatus = MediaItemStatus.BACKLOG,
	executor: typeof db | Tx = db,
): Promise<number> {
	const purchaseStatus =
		values.type === MediaItemType.PODCAST
			? PurchaseStatus.FREE
			: PurchaseStatus.NOT_PURCHASED;

	const [newItem] = await executor
		.insert(mediaItems)
		.values({
			userId,
			...values,
			status,
			seriesId,
			creatorId,
			purchaseStatus,
		})
		.onConflictDoNothing()
		.returning({ id: mediaItems.id });

	if (newItem) return newItem.id;

	// Lost a race against a concurrent add of the same external item.
	const [existing] = await executor
		.select({ id: mediaItems.id })
		.from(mediaItems)
		.where(
			and(
				eq(mediaItems.userId, userId),
				eq(mediaItems.externalId, values.externalId),
				eq(mediaItems.externalSource, values.externalSource),
			),
		);
	if (!existing) throw new Error("Failed to create library entry");
	return existing.id;
}
