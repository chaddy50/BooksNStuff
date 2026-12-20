import { and, asc, count, eq, exists, inArray, or, sql } from "drizzle-orm";

import { db } from "#/database/index";
import {
	type Creator,
	creatorAliases,
	creators,
	mediaItemCreators,
	mediaItems,
} from "#/database/schema";
import {
	deriveCreatorRole,
	groupMediaItemTypesByCreatorMetadataKey,
} from "#/lib/creator";
import { computeProfileStats } from "#/lib/queries/profileStats";
import { attachRatingsAndProgress } from "#/lib/queries/ratingsAndProgressQuery.server";
import type { TaxonomyEntry, TaxonomyMutationResult } from "#/lib/taxonomy";
import {
	isDuplicateNameError,
	removeValueFromViewFilters,
	renameValueInViewFilters,
	requireNonEmptyName,
} from "#/lib/taxonomy.server";

/**
 * Find an existing creator row for (userId, name), or create one with the
 * provided biography. Returns the creatorId.
 *
 * If the creator already exists with a null biography and a non-null biography
 * is provided, the row is updated so repeated backfill runs can fill in bios.
 *
 * This file uses the .server.ts convention — it must never be statically
 * imported by client-side code. Import it only from server function handler
 * bodies or other server-only modules.
 */
export async function findOrCreateCreator(
	name: string,
	userId: string,
	biography: string | null,
): Promise<number> {
	const existing = await findCreatorByName(name, userId);
	if (existing) {
		if (biography && !existing.biography) {
			await db
				.update(creators)
				.set({ biography })
				.where(eq(creators.id, existing.id));
		}
		return existing.id;
	}

	const aliasedCreatorId = await findAliasedCreatorId(name, userId);
	if (aliasedCreatorId !== undefined) {
		return aliasedCreatorId;
	}

	await db
		.insert(creators)
		.values({ userId, name, biography })
		.onConflictDoNothing();

	const [row] = await db
		.select({ id: creators.id })
		.from(creators)
		.where(and(eq(creators.userId, userId), eq(creators.name, name)));

	if (!row) {
		throw new Error(`Failed to find or create creator "${name}"`);
	}

	return row.id;
}

async function findAliasedCreatorId(
	alias: string,
	userId: string,
): Promise<number | undefined> {
	const [row] = await db
		.select({ creatorId: creatorAliases.creatorId })
		.from(creatorAliases)
		.where(
			and(eq(creatorAliases.userId, userId), eq(creatorAliases.alias, alias)),
		);

	return row?.creatorId;
}

async function findCreatorByName(
	name: string,
	userId: string,
): Promise<Creator | undefined> {
	const [creator] = await db
		.select()
		.from(creators)
		.where(and(eq(creators.userId, userId), eq(creators.name, name)));

	return creator;
}

export async function fetchCreatorDetails(creatorId: number, userId: string) {
	const [row] = await db
		.select()
		.from(creators)
		.where(and(eq(creators.id, creatorId), eq(creators.userId, userId)));

	if (!row) {
		throw new Error(`Creator ${creatorId} not found`);
	}

	const items = await db
		.select({
			id: mediaItems.id,
			status: mediaItems.status,
			purchaseStatus: mediaItems.purchaseStatus,
			expectedReleaseDate: mediaItems.expectedReleaseDate,
			title: mediaItems.title,
			type: mediaItems.type,
			coverImageUrl: mediaItems.coverImageUrl,
			metadata: mediaItems.metadata,
		})
		.from(mediaItems)
		.where(
			and(
				eq(mediaItems.userId, userId),
				or(
					eq(mediaItems.creatorId, creatorId),
					exists(
						db
							.select({ one: sql`1` })
							.from(mediaItemCreators)
							.where(
								and(
									eq(mediaItemCreators.mediaItemId, mediaItems.id),
									eq(mediaItemCreators.creatorId, creatorId),
								),
							),
					),
				),
			),
		)
		.orderBy(asc(mediaItems.releaseDate), asc(mediaItems.sortTitle));

	const role = deriveCreatorRole(items.map((item) => item.type));
	const aliases = await fetchCreatorAliases(creatorId, userId);

	if (items.length === 0) {
		return { ...row, items: [], stats: computeProfileStats([]), role, aliases };
	}

	const itemsWithRatings = await attachRatingsAndProgress(items);

	return {
		...row,
		items: itemsWithRatings,
		stats: computeProfileStats(itemsWithRatings),
		role,
		aliases,
	};
}

/** Every alternate name a creator was previously known under, alphabetically. */
async function fetchCreatorAliases(
	creatorId: number,
	userId: string,
): Promise<string[]> {
	const rows = await db
		.select({ alias: creatorAliases.alias })
		.from(creatorAliases)
		.where(
			and(
				eq(creatorAliases.creatorId, creatorId),
				eq(creatorAliases.userId, userId),
			),
		)
		.orderBy(asc(creatorAliases.alias));

	return rows.map((row) => row.alias);
}

/**
 * Every creator the user owns, including unused ones, with how many items
 * credit them — whether as the item's primary creator (`mediaItems.creatorId`)
 * or as a co-credit (`mediaItemCreators`), matching how `fetchCreatorDetails`
 * already finds a creator's items via both paths.
 */
export async function getCreatorsWithUsage(
	userId: string,
): Promise<TaxonomyEntry[]> {
	return db
		.select({
			id: creators.id,
			name: creators.name,
			itemCount: count(mediaItems.id),
		})
		.from(creators)
		.leftJoin(
			mediaItems,
			and(
				eq(mediaItems.userId, userId),
				or(
					eq(mediaItems.creatorId, creators.id),
					exists(
						db
							.select({ one: sql`1` })
							.from(mediaItemCreators)
							.where(
								and(
									eq(mediaItemCreators.mediaItemId, mediaItems.id),
									eq(mediaItemCreators.creatorId, creators.id),
								),
							),
					),
				),
			),
		)
		.where(eq(creators.userId, userId))
		.groupBy(creators.id)
		.orderBy(asc(creators.sortName));
}

/**
 * Creates a creator the user asked for by name. Reports a name they already
 * own as a conflict rather than absorbing it, matching `createGenre`.
 */
export async function createCreator(
	name: string,
	userId: string,
): Promise<TaxonomyMutationResult> {
	const trimmedName = requireNonEmptyName(name);

	const existingCreator = await findCreatorByName(trimmedName, userId);
	if (existingCreator !== undefined) {
		return { status: "conflict" };
	}

	try {
		await db
			.insert(creators)
			.values({ userId, name: trimmedName, biography: null });
	} catch (error) {
		if (isDuplicateNameError(error)) {
			return { status: "conflict" };
		}
		throw error;
	}

	return { status: "ok" };
}

export type UpdateCreatorMetadataInput = {
	creatorId: number;
	name: string;
	biography?: string;
};

/**
 * Updates a creator's name and biography from the Creator Details page. The
 * name half delegates to `renameCreator` so both this and the Settings
 * "Creators" tab share the same conflict handling, metadata sync, and
 * saved-view filter rewrite; biography is owned here since `renameCreator`
 * (modeled on the genre/tag taxonomy, which has no biography concept) has no
 * biography parameter.
 */
export async function updateCreatorMetadata(
	data: UpdateCreatorMetadataInput,
	userId: string,
): Promise<void> {
	const { creatorId, name, biography } = data;

	const current = await findOwnedCreator(creatorId, userId);

	if (current.name !== name) {
		const result = await renameCreator(creatorId, name, userId);
		if (result.status === "conflict") {
			throw new Error(`A creator named "${name}" already exists.`);
		}
	}

	await db
		.update(creators)
		.set({ biography: biography ?? null })
		.where(and(eq(creators.id, creatorId), eq(creators.userId, userId)));
}

/**
 * Renames one of the user's creators: the name column, the per-type JSONB
 * metadata key on every linked item, and any saved-view filter that names the
 * old value. Rejects a name they already own instead of merging the two —
 * `mergeCreators` is the explicit path for that.
 */
export async function renameCreator(
	creatorId: number,
	name: string,
	userId: string,
): Promise<TaxonomyMutationResult> {
	const trimmedName = requireNonEmptyName(name);
	const creator = await findOwnedCreator(creatorId, userId);

	if (creator.name === trimmedName) {
		return { status: "ok" };
	}

	const conflictingCreator = await findCreatorByName(trimmedName, userId);
	if (conflictingCreator !== undefined) {
		return { status: "conflict" };
	}

	try {
		await db
			.update(creators)
			.set({ name: trimmedName })
			.where(eq(creators.id, creatorId));
	} catch (error) {
		if (isDuplicateNameError(error)) {
			return { status: "conflict" };
		}
		throw error;
	}

	await syncCreatorNameInItemMetadata(db, creatorId, trimmedName, userId);
	await renameValueInViewFilters(userId, "creators", creator.name, trimmedName);

	return { status: "ok" };
}

/**
 * Deletes one of the user's creators. `media_items.creator_id` is `set null`,
 * so items survive with no primary creator; `media_item_creators` rows
 * cascade away. Also drops the name from any saved-view filter, matching
 * `deleteGenre`/`deleteTag`.
 */
export async function deleteCreator(
	creatorId: number,
	userId: string,
): Promise<void> {
	const creator = await findOwnedCreator(creatorId, userId);

	await db.delete(creators).where(eq(creators.id, creatorId));
	await removeValueFromViewFilters(userId, "creators", creator.name);
}

/**
 * Folds the source creator into the target: every item the source is linked
 * to (primary or co-credited) moves to the target, the target's item
 * metadata is resynced to the target's name, the source's name becomes an
 * alias of the target so a later import using that name resolves to the
 * target instead of recreating the duplicate, and the source is deleted.
 * Irreversible.
 */
export async function mergeCreators(
	sourceCreatorId: number,
	targetCreatorId: number,
	userId: string,
): Promise<void> {
	if (sourceCreatorId === targetCreatorId) {
		throw new Error("Cannot merge a creator into itself");
	}

	const sourceCreator = await findOwnedCreator(sourceCreatorId, userId);
	const targetCreator = await findOwnedCreator(targetCreatorId, userId);

	await db.transaction(async (transaction) => {
		// Repointing before the delete keeps the `set null` cascade from firing —
		// otherwise these items would end up with no creator instead of the target.
		await transaction
			.update(mediaItems)
			.set({ creatorId: targetCreatorId })
			.where(
				and(
					eq(mediaItems.creatorId, sourceCreatorId),
					eq(mediaItems.userId, userId),
				),
			);

		await reassignMediaItemCreatorCredits(
			transaction,
			sourceCreatorId,
			targetCreatorId,
		);

		await syncCreatorNameInItemMetadata(
			transaction,
			targetCreatorId,
			targetCreator.name,
			userId,
		);

		// Anyone previously aliased to the source (an earlier merge into it) now
		// resolves to the target instead, so chained merges keep working.
		await transaction
			.update(creatorAliases)
			.set({ creatorId: targetCreatorId })
			.where(
				and(
					eq(creatorAliases.creatorId, sourceCreatorId),
					eq(creatorAliases.userId, userId),
				),
			);

		await transaction
			.insert(creatorAliases)
			.values({ userId, alias: sourceCreator.name, creatorId: targetCreatorId })
			.onConflictDoUpdate({
				target: [creatorAliases.userId, creatorAliases.alias],
				set: { creatorId: targetCreatorId },
			});

		// The alias insert/repoint above already moved everything off the
		// source, so this cascade has nothing left to clean up.
		await transaction.delete(creators).where(eq(creators.id, sourceCreatorId));
	});

	// Outside the transaction because the helper closes over the pooled
	// client, matching mergeGenres.
	await renameValueInViewFilters(
		userId,
		"creators",
		sourceCreator.name,
		targetCreator.name,
	);
}

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Moves every `mediaItemCreators` co-credit row from the source creator to
 * the target. An item already crediting both (rare — e.g. two names for the
 * same person both listed as co-authors on one book) would otherwise
 * collide with `media_item_creators_item_creator_unique`, so that case
 * drops the now-redundant source row instead of updating it.
 */
async function reassignMediaItemCreatorCredits(
	transaction: Tx,
	sourceCreatorId: number,
	targetCreatorId: number,
): Promise<void> {
	const sourceCredits = await transaction
		.select({ mediaItemId: mediaItemCreators.mediaItemId })
		.from(mediaItemCreators)
		.where(eq(mediaItemCreators.creatorId, sourceCreatorId));

	for (const { mediaItemId } of sourceCredits) {
		const [existingTargetCredit] = await transaction
			.select({ id: mediaItemCreators.id })
			.from(mediaItemCreators)
			.where(
				and(
					eq(mediaItemCreators.mediaItemId, mediaItemId),
					eq(mediaItemCreators.creatorId, targetCreatorId),
				),
			);

		if (existingTargetCredit) {
			await transaction
				.delete(mediaItemCreators)
				.where(
					and(
						eq(mediaItemCreators.mediaItemId, mediaItemId),
						eq(mediaItemCreators.creatorId, sourceCreatorId),
					),
				);
		} else {
			await transaction
				.update(mediaItemCreators)
				.set({ creatorId: targetCreatorId })
				.where(
					and(
						eq(mediaItemCreators.mediaItemId, mediaItemId),
						eq(mediaItemCreators.creatorId, sourceCreatorId),
					),
				);
		}
	}
}

async function findOwnedCreator(
	creatorId: number,
	userId: string,
): Promise<Creator> {
	const [creator] = await db
		.select()
		.from(creators)
		.where(and(eq(creators.id, creatorId), eq(creators.userId, userId)));

	if (!creator) {
		throw new Error(`Creator ${creatorId} not found`);
	}

	return creator;
}

type DatabaseOrTransaction = typeof db | Tx;

/**
 * Rewrites the JSONB creator-name key (`author`/`director`/`creator`/
 * `developer`, depending on media type) on every item this creator is the
 * *primary* creator of, to `name`. Shared by `renameCreator` and
 * `mergeCreators`, which passes a transaction so the write lands atomically
 * with the rest of the merge.
 *
 * Note the bare jsonb_set — an item whose metadata is SQL NULL keeps NULL.
 * That is pre-existing behavior, carried forward unchanged.
 */
async function syncCreatorNameInItemMetadata(
	database: DatabaseOrTransaction,
	creatorId: number,
	name: string,
	userId: string,
): Promise<void> {
	for (const { key, types } of groupMediaItemTypesByCreatorMetadataKey()) {
		await database
			.update(mediaItems)
			.set({
				metadata: sql`jsonb_set(${mediaItems.metadata}, ${sql.raw(`'{${key}}'`)}, ${JSON.stringify(name)}::jsonb)`,
			})
			.where(
				and(
					eq(mediaItems.userId, userId),
					eq(mediaItems.creatorId, creatorId),
					inArray(mediaItems.type, [...types]),
				),
			);
	}
}
