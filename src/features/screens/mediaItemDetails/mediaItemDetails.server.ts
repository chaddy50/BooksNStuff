import {
	and,
	count,
	desc,
	eq,
	isNotNull,
	isNull,
	type SQL,
	sql,
} from "drizzle-orm";

import { db } from "#/database/index";
import {
	type ConsumptionInfo,
	creators,
	type FictionRating,
	genres,
	mediaItemInstances,
	mediaItemProgressUpdates,
	mediaItems,
	mediaItemTags,
	type SeasonReview,
	series,
	tags,
} from "#/database/schema";
import { creatorMetadataKey } from "#/lib/creator";
import { MediaItemStatus, type MediaItemType } from "#/lib/enums";
import {
	getMediaItemCreators,
	syncMediaItemCreators,
} from "#/lib/queries/mediaItemCreatorsQuery.server";
import { parseProgressPercentColumn } from "#/lib/queries/progressQuery.server";
import { parseRatingColumn } from "#/lib/queries/ratingsQuery.server";
import {
	demoteStaleNextUpItems,
	type SeriesCompletionConfirmation,
	syncSeriesStatus,
	syncSeriesStatusWithCompletionConfirmation,
} from "#/lib/queries/seriesQuery.server";
import { getLocalDateString } from "#/lib/utils";
import { inferStatusFromInstances } from "./mediaItemDetails";
import { getRelatedMediaItems } from "./relatedItems.server";
import { getResourceLinks } from "./resourceLinks.server";

/**
 * The read and write logic behind the media item details screen.
 *
 * Every mutation here is scoped by `(id, userId)`. Since the item row carries
 * both the user's tracking state and their own copy of the descriptive data, a
 * `mediaItemId` the caller does not own matches zero rows and the write is a
 * no-op — there is no shared row left for one user's edit to reach.
 *
 * This file uses the .server.ts convention — it must never be statically
 * imported by client-side code. Import it only from server function handler
 * bodies or other server-only modules.
 */

export async function getMediaItemDetailsForUser(id: number, userId: string) {
	const [row] = await db
		.select({
			id: mediaItems.id,
			status: mediaItems.status,
			statusChangedAt: mediaItems.statusChangedAt,
			droppedReason: mediaItems.droppedReason,
			purchaseStatus: mediaItems.purchaseStatus,
			expectedReleaseDate: mediaItems.expectedReleaseDate,
			seriesId: mediaItems.seriesId,
			seriesName: series.name,
			creatorId: mediaItems.creatorId,
			creatorName: creators.name,
			genreId: mediaItems.genreId,
			genreName: genres.name,
			title: mediaItems.title,
			type: mediaItems.type,
			description: mediaItems.description,
			coverImageUrl: mediaItems.coverImageUrl,
			releaseDate: mediaItems.releaseDate,
			metadata: mediaItems.metadata,
		})
		.from(mediaItems)
		.leftJoin(series, eq(mediaItems.seriesId, series.id))
		.leftJoin(creators, eq(mediaItems.creatorId, creators.id))
		.leftJoin(genres, eq(mediaItems.genreId, genres.id))
		.where(and(eq(mediaItems.id, id), eq(mediaItems.userId, userId)));

	if (!row) throw new Error(`Entry ${id} not found`);

	const instances = await db
		.select({
			id: mediaItemInstances.id,
			rating: mediaItemInstances.rating,
			fictionRating: mediaItemInstances.fictionRating,
			seasonReviews: mediaItemInstances.seasonReviews,
			consumptionInfo: mediaItemInstances.consumptionInfo,
			reviewText: mediaItemInstances.reviewText,
			progressPercent: mediaItemInstances.progressPercent,
			startedAt: mediaItemInstances.startedAt,
			completedAt: mediaItemInstances.completedAt,
		})
		.from(mediaItemInstances)
		.where(eq(mediaItemInstances.mediaItemId, id))
		.orderBy(desc(mediaItemInstances.id));

	const itemTags = await db
		.select({ name: tags.name })
		.from(mediaItemTags)
		.innerJoin(tags, eq(tags.id, mediaItemTags.tagId))
		.where(eq(mediaItemTags.mediaItemId, id))
		.orderBy(tags.name);

	const [relatedItems, resourceLinks, itemCreators] = await Promise.all([
		getRelatedMediaItems(id, userId),
		getResourceLinks(id, userId),
		getMediaItemCreators(id),
	]);

	return {
		...row,
		tags: itemTags.map((t) => t.name),
		instances: instances.map((i) => ({
			...i,
			rating: parseRatingColumn(i.rating),
			progressPercent: parseProgressPercentColumn(i.progressPercent),
		})),
		relatedItems,
		resourceLinks,
		creators: itemCreators,
	};
}

export type SaveInstanceInput = {
	mediaItemId: number;
	instanceId?: number;
	rating?: string;
	fictionRating?: FictionRating;
	reviewText?: string;
	startedAt?: string;
	completedAt?: string;
	progressPercent?: string;
	seasonReviews?: SeasonReview[];
	consumptionInfo?: { method: string; controlMethod?: string };
	/** The caller's local date, used to stamp statusChangedAt. Falls back to the server's own date when omitted. */
	today?: string;
};

/** Empty-string form fields mean "cleared", so they are stored as null too. */
function emptyToNull(value: string | undefined): string | null {
	return value || null;
}

function undefinedToNull<T>(value: T | undefined): T | null {
	return value ?? null;
}

/** Logs a history row for a real progressPercent change; a no-op save logs nothing. */
async function recordProgressUpdate(
	instanceId: number,
	previousProgressPercent: string | null,
	nextProgressPercent: string | null,
	recordedAt: string,
): Promise<void> {
	const previous = parseProgressPercentColumn(previousProgressPercent) ?? 0;
	const next = parseProgressPercentColumn(nextProgressPercent) ?? 0;
	const delta = next - previous;
	if (delta === 0) return;

	await db.insert(mediaItemProgressUpdates).values({
		mediaItemInstanceId: instanceId,
		progressPercentDelta: delta.toString(),
		recordedAt,
	});
}

function buildInstanceValues(data: SaveInstanceInput) {
	const completedAt = emptyToNull(data.completedAt);
	return {
		rating: undefinedToNull(data.rating),
		fictionRating: undefinedToNull(data.fictionRating),
		seasonReviews: undefinedToNull(data.seasonReviews),
		consumptionInfo: undefinedToNull(
			data.consumptionInfo,
		) as ConsumptionInfo | null,
		reviewText: emptyToNull(data.reviewText),
		startedAt: emptyToNull(data.startedAt),
		completedAt,
		progressPercent: completedAt
			? "100.0000"
			: undefinedToNull(data.progressPercent),
	};
}

/** The caller's local date when supplied, otherwise the server's own. */
function resolveToday(callerToday: string | undefined): string {
	return callerToday ?? getLocalDateString(new Date());
}

async function upsertInstance(
	mediaItemId: number,
	instanceId: number | undefined,
	values: ReturnType<typeof buildInstanceValues>,
	today: string,
): Promise<void> {
	if (instanceId) {
		const [existingInstance] = await db
			.select({ progressPercent: mediaItemInstances.progressPercent })
			.from(mediaItemInstances)
			.where(
				and(
					eq(mediaItemInstances.id, instanceId),
					eq(mediaItemInstances.mediaItemId, mediaItemId),
				),
			);
		if (!existingInstance) throw new Error("Instance not found");

		await db
			.update(mediaItemInstances)
			.set(values)
			.where(
				and(
					eq(mediaItemInstances.id, instanceId),
					eq(mediaItemInstances.mediaItemId, mediaItemId),
				),
			);

		await recordProgressUpdate(
			instanceId,
			existingInstance.progressPercent,
			values.progressPercent,
			today,
		);
		return;
	}

	const [insertedInstance] = await db
		.insert(mediaItemInstances)
		.values({ mediaItemId, ...values })
		.returning({ id: mediaItemInstances.id });
	if (insertedInstance) {
		await recordProgressUpdate(
			insertedInstance.id,
			null,
			values.progressPercent,
			today,
		);
	}
}

/** Writes an item's status, stamping statusChangedAt and droppedReason only when it actually changed. */
async function writeItemStatus(
	mediaItemId: number,
	userId: string,
	newStatus: MediaItemStatus,
	previousStatus: MediaItemStatus,
	today: string,
	dropReason?: string,
): Promise<void> {
	const hasStatusChanged = newStatus !== previousStatus;
	const droppedReason =
		newStatus === MediaItemStatus.DROPPED ? dropReason?.trim() || null : null;
	await db
		.update(mediaItems)
		.set({
			status: newStatus,
			...(hasStatusChanged && { statusChangedAt: today, droppedReason }),
		})
		.where(and(eq(mediaItems.id, mediaItemId), eq(mediaItems.userId, userId)));
}

function isActiveStatus(status: MediaItemStatus): boolean {
	return (
		status === MediaItemStatus.IN_PROGRESS ||
		status === MediaItemStatus.COMPLETED
	);
}

function didItemNewlyComplete(
	previousStatus: MediaItemStatus,
	newStatus: MediaItemStatus,
): boolean {
	return (
		previousStatus !== MediaItemStatus.COMPLETED &&
		newStatus === MediaItemStatus.COMPLETED
	);
}

async function syncSeriesAfterItemStatusChange(
	seriesId: number | null,
	userId: string,
	previousStatus: MediaItemStatus,
	newStatus: MediaItemStatus,
	mediaItemId: number,
): Promise<SeriesCompletionConfirmation | null> {
	if (!seriesId) return null;

	const hasBecomeActive =
		newStatus !== previousStatus && isActiveStatus(newStatus);
	if (hasBecomeActive) {
		await demoteStaleNextUpItems(seriesId, userId, mediaItemId);
	}

	return syncSeriesStatusWithCompletionConfirmation(
		seriesId,
		userId,
		didItemNewlyComplete(previousStatus, newStatus),
	);
}

export async function saveInstanceForUser(
	data: SaveInstanceInput,
	userId: string,
): Promise<SeriesCompletionConfirmation | null> {
	const { mediaItemId, instanceId } = data;

	const [item] = await db
		.select({ seriesId: mediaItems.seriesId, status: mediaItems.status })
		.from(mediaItems)
		.where(and(eq(mediaItems.id, mediaItemId), eq(mediaItems.userId, userId)));
	if (!item) throw new Error("Media item not found");

	const today = resolveToday(data.today);
	await upsertInstance(
		mediaItemId,
		instanceId,
		buildInstanceValues(data),
		today,
	);

	const instances = await db
		.select({
			startedAt: mediaItemInstances.startedAt,
			completedAt: mediaItemInstances.completedAt,
		})
		.from(mediaItemInstances)
		.where(eq(mediaItemInstances.mediaItemId, mediaItemId));

	const newStatus = inferStatusFromInstances(instances, item.status);
	await writeItemStatus(mediaItemId, userId, newStatus, item.status, today);

	return syncSeriesAfterItemStatusChange(
		item.seriesId,
		userId,
		item.status,
		newStatus,
		mediaItemId,
	);
}

/** Updates only an instance's progressPercent, leaving every other column untouched. */
export async function updateInstanceProgressForUser(
	instanceId: number,
	progressPercent: string,
	userId: string,
	callerToday?: string,
): Promise<void> {
	const [instance] = await db
		.select({ progressPercent: mediaItemInstances.progressPercent })
		.from(mediaItemInstances)
		.innerJoin(mediaItems, eq(mediaItems.id, mediaItemInstances.mediaItemId))
		.where(
			and(eq(mediaItemInstances.id, instanceId), eq(mediaItems.userId, userId)),
		);
	if (!instance) throw new Error("Media item not found");

	await db
		.update(mediaItemInstances)
		.set({ progressPercent })
		.where(eq(mediaItemInstances.id, instanceId));

	await recordProgressUpdate(
		instanceId,
		instance.progressPercent,
		progressPercent,
		resolveToday(callerToday),
	);
}

export async function deleteInstanceForUser(
	instanceId: number,
	userId: string,
	callerToday?: string,
): Promise<SeriesCompletionConfirmation | null> {
	const [instanceBeingDeleted] = await db
		.select({
			mediaItemId: mediaItemInstances.mediaItemId,
			status: mediaItems.status,
		})
		.from(mediaItemInstances)
		.innerJoin(mediaItems, eq(mediaItems.id, mediaItemInstances.mediaItemId))
		.where(
			and(eq(mediaItemInstances.id, instanceId), eq(mediaItems.userId, userId)),
		);
	if (!instanceBeingDeleted) return null;

	await db
		.delete(mediaItemInstances)
		.where(eq(mediaItemInstances.id, instanceId));

	const remainingInstances = await db
		.select({
			startedAt: mediaItemInstances.startedAt,
			completedAt: mediaItemInstances.completedAt,
		})
		.from(mediaItemInstances)
		.where(
			eq(mediaItemInstances.mediaItemId, instanceBeingDeleted.mediaItemId),
		);

	const newStatus = inferStatusFromInstances(
		remainingInstances,
		instanceBeingDeleted.status,
	);
	await writeItemStatus(
		instanceBeingDeleted.mediaItemId,
		userId,
		newStatus,
		instanceBeingDeleted.status,
		resolveToday(callerToday),
	);

	const [item] = await db
		.select({ seriesId: mediaItems.seriesId })
		.from(mediaItems)
		.where(
			and(
				eq(mediaItems.id, instanceBeingDeleted.mediaItemId),
				eq(mediaItems.userId, userId),
			),
		);

	return syncSeriesAfterItemStatusChange(
		item?.seriesId ?? null,
		userId,
		instanceBeingDeleted.status,
		newStatus,
		instanceBeingDeleted.mediaItemId,
	);
}

async function requireOwnedMediaItem(mediaItemId: number, userId: string) {
	const [item] = await db
		.select({ seriesId: mediaItems.seriesId, status: mediaItems.status })
		.from(mediaItems)
		.where(and(eq(mediaItems.id, mediaItemId), eq(mediaItems.userId, userId)));
	if (!item) throw new Error("Media item not found");
	return item;
}

async function findUnfinishedInstance(mediaItemId: number) {
	const [instance] = await db
		.select({
			id: mediaItemInstances.id,
			progressPercent: mediaItemInstances.progressPercent,
		})
		.from(mediaItemInstances)
		.where(
			and(
				eq(mediaItemInstances.mediaItemId, mediaItemId),
				isNotNull(mediaItemInstances.startedAt),
				isNull(mediaItemInstances.completedAt),
			),
		)
		.orderBy(desc(mediaItemInstances.id))
		.limit(1);
	return instance ?? null;
}

async function startInstanceIfNeeded(mediaItemId: number, today: string) {
	const existingUnfinishedInstance = await findUnfinishedInstance(mediaItemId);
	if (existingUnfinishedInstance) return;
	await db.insert(mediaItemInstances).values({ mediaItemId, startedAt: today });
}

async function completeUnfinishedInstance(mediaItemId: number, today: string) {
	const unfinishedInstance = await findUnfinishedInstance(mediaItemId);
	if (!unfinishedInstance) return;
	await recordProgressUpdate(
		unfinishedInstance.id,
		unfinishedInstance.progressPercent,
		"100.0000",
		today,
	);
	await db
		.update(mediaItemInstances)
		.set({ completedAt: today, progressPercent: "100.0000" })
		.where(eq(mediaItemInstances.id, unfinishedInstance.id));
}

/** Starts or completes the underlying instance to match an explicit status change. */
async function applyStatusSideEffects(
	mediaItemId: number,
	status: MediaItemStatus,
	today: string,
): Promise<void> {
	if (status === MediaItemStatus.IN_PROGRESS) {
		await startInstanceIfNeeded(mediaItemId, today);
	} else if (status === MediaItemStatus.COMPLETED) {
		await completeUnfinishedInstance(mediaItemId, today);
	}
}

export async function updateMediaItemStatusForUser(
	mediaItemId: number,
	status: MediaItemStatus,
	userId: string,
	callerToday?: string,
	dropReason?: string,
): Promise<SeriesCompletionConfirmation | null> {
	const item = await requireOwnedMediaItem(mediaItemId, userId);
	const today = resolveToday(callerToday);

	await applyStatusSideEffects(mediaItemId, status, today);
	await writeItemStatus(
		mediaItemId,
		userId,
		status,
		item.status,
		today,
		dropReason,
	);

	return syncSeriesAfterItemStatusChange(
		item.seriesId,
		userId,
		item.status,
		status,
		mediaItemId,
	);
}

export type UpdateMediaItemMetadataInput = {
	mediaItemId: number;
	title: string;
	description?: string;
	coverImageUrl?: string;
	releaseDate?: string;
	metadata: unknown;
};

export async function updateMediaItemMetadata(
	data: UpdateMediaItemMetadataInput,
	userId: string,
): Promise<void> {
	await db
		.update(mediaItems)
		.set({
			title: data.title,
			description: data.description || null,
			coverImageUrl: data.coverImageUrl || null,
			releaseDate: data.releaseDate || null,
			metadata: data.metadata as typeof mediaItems.$inferInsert.metadata,
		})
		.where(
			and(eq(mediaItems.id, data.mediaItemId), eq(mediaItems.userId, userId)),
		);
}

export type UpdateMediaItemSeriesInput = {
	mediaItemId: number;
	type: MediaItemType;
	seriesId: number | null;
	newSeriesName?: string;
};

async function resolveSeriesIdAndName(
	data: UpdateMediaItemSeriesInput,
	userId: string,
): Promise<{
	resolvedSeriesId: number | null;
	resolvedSeriesName: string | null;
}> {
	if (data.newSeriesName) {
		const [newSeries] = await db
			.insert(series)
			.values({ name: data.newSeriesName, type: data.type, userId })
			.returning({ id: series.id });
		if (!newSeries) throw new Error("Failed to create series");
		return {
			resolvedSeriesId: newSeries.id,
			resolvedSeriesName: data.newSeriesName,
		};
	}
	if (data.seriesId === null) {
		return { resolvedSeriesId: null, resolvedSeriesName: null };
	}

	const [existing] = await db
		.select({ name: series.name })
		.from(series)
		.where(and(eq(series.id, data.seriesId), eq(series.userId, userId)));
	if (!existing) throw new Error("Series not found");
	return {
		resolvedSeriesId: data.seriesId,
		resolvedSeriesName: existing.name,
	};
}

async function setSeriesMetadata(
	itemPredicate: ReturnType<typeof and>,
	resolvedSeriesName: string | null,
): Promise<void> {
	if (resolvedSeriesName) {
		await db
			.update(mediaItems)
			.set({
				metadata: sql`jsonb_set(coalesce(${mediaItems.metadata}, '{}'), '{series}', ${JSON.stringify(resolvedSeriesName)}::jsonb)`,
			})
			.where(itemPredicate);
		return;
	}
	await db
		.update(mediaItems)
		.set({ metadata: sql`${mediaItems.metadata} - 'series'` })
		.where(itemPredicate);
}

// Sync the old series (item left) and new series (item joined). Leaving a
// series is not itself a completion event, so the old series is never
// silently auto-completed by this.
async function syncOldAndNewSeriesStatus(
	previousSeriesId: number | null | undefined,
	resolvedSeriesId: number | null,
	userId: string,
): Promise<void> {
	if (previousSeriesId) {
		await syncSeriesStatus(previousSeriesId, userId, {
			allowCompleting: false,
		});
	}
	if (resolvedSeriesId && resolvedSeriesId !== previousSeriesId) {
		await syncSeriesStatus(resolvedSeriesId, userId);
	}
}

export async function updateMediaItemSeries(
	data: UpdateMediaItemSeriesInput,
	userId: string,
): Promise<void> {
	const [currentItem] = await db
		.select({ seriesId: mediaItems.seriesId })
		.from(mediaItems)
		.where(
			and(eq(mediaItems.id, data.mediaItemId), eq(mediaItems.userId, userId)),
		);
	if (!currentItem) {
		throw new Error("Unauthorized");
	}

	const { resolvedSeriesId, resolvedSeriesName } = await resolveSeriesIdAndName(
		data,
		userId,
	);

	const itemPredicate = and(
		eq(mediaItems.id, data.mediaItemId),
		eq(mediaItems.userId, userId),
	);

	await db
		.update(mediaItems)
		.set({ seriesId: resolvedSeriesId })
		.where(itemPredicate);

	await setSeriesMetadata(itemPredicate, resolvedSeriesName);

	await syncOldAndNewSeriesStatus(
		currentItem.seriesId,
		resolvedSeriesId,
		userId,
	);
}

export type CreatorEntry =
	| { mode: "existing"; creatorId: number }
	| { mode: "new"; name: string };

export type UpdateMediaItemCreatorInput = {
	mediaItemId: number;
	type: MediaItemType;
	creators: CreatorEntry[];
};

async function resolveCreatorEntry(
	entry: CreatorEntry,
	userId: string,
): Promise<{ id: number; name: string }> {
	if (entry.mode === "new") {
		const [newCreator] = await db
			.insert(creators)
			.values({ name: entry.name, userId, biography: null })
			.returning({ id: creators.id });
		if (!newCreator) throw new Error("Failed to create creator");
		return { id: newCreator.id, name: entry.name };
	}

	const [existing] = await db
		.select({ name: creators.name })
		.from(creators)
		.where(and(eq(creators.id, entry.creatorId), eq(creators.userId, userId)));
	if (!existing) throw new Error("Creator not found");
	return { id: entry.creatorId, name: existing.name };
}

async function resolveAllCreatorEntries(
	entries: CreatorEntry[],
	userId: string,
): Promise<Array<{ id: number; name: string }>> {
	const resolved: Array<{ id: number; name: string }> = [];
	for (const entry of entries) {
		resolved.push(await resolveCreatorEntry(entry, userId));
	}
	return resolved;
}

/** Writes the resolved creator names (joined, or removes the key when there are none) into the type's metadata key. */
async function syncCreatorMetadataKey(
	itemPredicate: SQL | undefined,
	metadataKey: string,
	resolvedCreators: Array<{ id: number; name: string }>,
): Promise<void> {
	if (resolvedCreators.length === 0) {
		await db
			.update(mediaItems)
			.set({ metadata: sql`${mediaItems.metadata} - ${metadataKey}` })
			.where(itemPredicate);
		return;
	}

	const joinedCreatorName = resolvedCreators.map((c) => c.name).join(", ");
	await db
		.update(mediaItems)
		.set({
			metadata: sql`jsonb_set(coalesce(${mediaItems.metadata}, '{}'), ${sql.raw(`'{${metadataKey}}'`)}, ${JSON.stringify(joinedCreatorName)}::jsonb)`,
		})
		.where(itemPredicate);
}

export async function updateMediaItemCreator(
	data: UpdateMediaItemCreatorInput,
	userId: string,
): Promise<void> {
	const [currentItem] = await db
		.select({ id: mediaItems.id })
		.from(mediaItems)
		.where(
			and(eq(mediaItems.id, data.mediaItemId), eq(mediaItems.userId, userId)),
		);
	if (!currentItem) {
		throw new Error("Unauthorized");
	}

	const resolvedCreators = await resolveAllCreatorEntries(
		data.creators,
		userId,
	);
	const primaryCreatorId = resolvedCreators[0]?.id ?? null;

	const itemPredicate = and(
		eq(mediaItems.id, data.mediaItemId),
		eq(mediaItems.userId, userId),
	);

	await db
		.update(mediaItems)
		.set({ creatorId: primaryCreatorId })
		.where(itemPredicate);

	await syncMediaItemCreators(
		data.mediaItemId,
		resolvedCreators.map((c) => c.id),
	);

	await syncCreatorMetadataKey(
		itemPredicate,
		creatorMetadataKey(data.type),
		resolvedCreators,
	);
}

export async function removeFromLibrary(
	mediaItemId: number,
	userId: string,
): Promise<void> {
	const [item] = await db
		.select({ id: mediaItems.id, seriesId: mediaItems.seriesId })
		.from(mediaItems)
		.where(and(eq(mediaItems.id, mediaItemId), eq(mediaItems.userId, userId)));

	if (!item) return;

	// Deleting the item takes its metadata with it and cascades to instances.
	await db.delete(mediaItems).where(eq(mediaItems.id, item.id));

	// If the item belonged to a series, delete the series if now empty,
	// otherwise sync the series status.
	if (!item.seriesId) return;

	const [remaining] = await db
		.select({ itemCount: count() })
		.from(mediaItems)
		.where(
			and(
				eq(mediaItems.seriesId, item.seriesId),
				eq(mediaItems.userId, userId),
			),
		);

	if (remaining?.itemCount === 0) {
		await db
			.delete(series)
			.where(and(eq(series.id, item.seriesId), eq(series.userId, userId)));
		return;
	}

	// Removing an item is not a completion event — don't let a departure
	// silently auto-complete the series it leaves behind.
	await syncSeriesStatus(item.seriesId, userId, { allowCompleting: false });
}
