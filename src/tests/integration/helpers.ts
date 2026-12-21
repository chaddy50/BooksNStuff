import { sql } from "drizzle-orm";
import {
	type ConsumptionInfo,
	creatorAliases,
	creators,
	type FictionRating,
	type FilterAndSortOptions,
	genres,
	type ItemSortField,
	mediaItemCreators,
	mediaItemInstances,
	mediaItemProgressUpdates,
	mediaItemRelations,
	mediaItemResourceLinks,
	mediaItems,
	mediaItemTags,
	nextUpItemOrder,
	type SeasonReview,
	type SeriesSortField,
	type SortDirection,
	series,
	tags,
	user,
	userSettings,
	type ViewSubject,
	viewGroups,
	viewItemOrder,
	views,
} from "#/database/schema";
import type {
	BookConsumptionMethod,
	GameControlMethod,
	GamePlatform,
	MediaItemStatus,
	MediaItemType,
	MovieConsumptionMethod,
	PurchaseStatus,
	TvShowConsumptionMethod,
} from "#/lib/enums";
import { testDb } from "./db";

// ---------------------------------------------------------------------------
// Truncation
// ---------------------------------------------------------------------------

/**
 * Removes all rows from every app table and resets serial IDs.
 * Call this in beforeEach so each test starts with a clean slate.
 *
 * Note: `series`, `creators`, `genres`, `tags`, `media_items`,
 * `media_item_instances`, `media_item_tags`, `media_item_relations`, `views`,
 * and `view_groups` all use plain-text userId (no FK to `user`), so those need
 * no auth rows. `view_item_order` needs none either — it inherits ownership
 * from the view it points at. `user_settings` and `next_up_item_order` are the
 * exceptions — both reference `user.id`, so seed a row with `insertUser`
 * before touching either.
 */
export async function truncateAll() {
	// `user` is a reserved word and must stay quoted. Truncating it cascades to
	// `session` and `account`, which is what we want between tests.
	await testDb.execute(sql`
		TRUNCATE
			user_settings,
			media_item_progress_updates,
			media_item_instances,
			media_item_tags,
			media_item_relations,
			media_item_resource_links,
			media_item_creators,
			view_item_order,
			next_up_item_order,
			media_items,
			series,
			creator_aliases,
			creators,
			genres,
			tags,
			views,
			view_groups,
			"user"
		RESTART IDENTITY CASCADE
	`);
}

// ---------------------------------------------------------------------------
// Row factories
// ---------------------------------------------------------------------------

type InsertMediaItemOptions = {
	userId: string;
	type: MediaItemType;
	title?: string;
	description?: string;
	coverImageUrl?: string;
	releaseDate?: string;
	externalId?: string;
	externalSource?: string;
	metadata?: Record<string, unknown>;
	status?: MediaItemStatus;
	purchaseStatus?: PurchaseStatus;
	expectedReleaseDate?: string;
	seriesId?: number;
	creatorId?: number;
	genreId?: number;
};

/** Inserts a `media_items` row — descriptive data and all — and returns its id. */
export async function insertMediaItem(
	options: InsertMediaItemOptions,
): Promise<number> {
	const [row] = await testDb
		.insert(mediaItems)
		.values({
			userId: options.userId,
			type: options.type,
			title: options.title ?? "Test Title",
			description: options.description ?? null,
			coverImageUrl: options.coverImageUrl ?? null,
			releaseDate: options.releaseDate ?? null,
			// A fresh UUID keeps the common case collision-free under the
			// (userId, externalId, externalSource) unique index; pin it explicitly
			// to seed two users holding the same external item.
			externalId: options.externalId ?? crypto.randomUUID(),
			externalSource: options.externalSource ?? "test",
			metadata: options.metadata ?? {},
			status: options.status ?? ("backlog" as MediaItemStatus),
			purchaseStatus:
				options.purchaseStatus ?? ("not_purchased" as PurchaseStatus),
			expectedReleaseDate: options.expectedReleaseDate ?? null,
			seriesId: options.seriesId ?? null,
			creatorId: options.creatorId ?? null,
			genreId: options.genreId ?? null,
		})
		.returning({ id: mediaItems.id });

	if (!row) throw new Error("insertMediaItem failed");
	return row.id;
}

type InsertInstanceOptions = {
	mediaItemId: number;
	completedAt?: string;
	startedAt?: string;
	rating?: string;
	reviewText?: string;
	fictionRating?: FictionRating;
	seasonReviews?: SeasonReview[];
	consumptionInfo?: ConsumptionInfo;
	progressPercent?: string;
};

const DEFAULT_INSTANCE_VALUES = {
	completedAt: null,
	startedAt: null,
	rating: null,
	reviewText: null,
	fictionRating: null,
	seasonReviews: null,
	consumptionInfo: null,
	progressPercent: null,
};

/** Inserts a `media_item_instances` row and returns its id. */
export async function insertInstance(
	options: InsertInstanceOptions,
): Promise<number> {
	const [row] = await testDb
		.insert(mediaItemInstances)
		.values({ ...DEFAULT_INSTANCE_VALUES, ...options })
		.returning({ id: mediaItemInstances.id });

	if (!row) throw new Error("insertInstance failed");
	return row.id;
}

type InsertProgressUpdateOptions = {
	mediaItemInstanceId: number;
	progressPercentDelta: string;
	recordedAt: string;
};

/** Inserts a `media_item_progress_updates` row and returns its id. */
export async function insertProgressUpdate(
	options: InsertProgressUpdateOptions,
): Promise<number> {
	const [row] = await testDb
		.insert(mediaItemProgressUpdates)
		.values(options)
		.returning({ id: mediaItemProgressUpdates.id });

	if (!row) throw new Error("insertProgressUpdate failed");
	return row.id;
}

type InsertSeriesOptions = {
	userId: string;
	name?: string;
	type: MediaItemType;
	status?: MediaItemStatus;
	rating?: string | null;
	description?: string | null;
	isOngoing?: boolean;
};

/** Inserts a `series` row and returns its id. */
export async function insertSeries({
	userId,
	name = "Test Series",
	type,
	status = "backlog" as MediaItemStatus,
	rating = null,
	description = null,
	isOngoing = false,
}: InsertSeriesOptions): Promise<number> {
	const [row] = await testDb
		.insert(series)
		.values({ userId, name, type, status, rating, description, isOngoing })
		.returning({ id: series.id });

	if (!row) throw new Error("insertSeries failed");
	return row.id;
}

type InsertGenreOptions = {
	userId: string;
	name: string;
};

/** Inserts a `genres` row and returns its id. */
export async function insertGenre(
	options: InsertGenreOptions,
): Promise<number> {
	const [row] = await testDb
		.insert(genres)
		.values({ userId: options.userId, name: options.name })
		.returning({ id: genres.id });

	if (!row) throw new Error("insertGenre failed");
	return row.id;
}

type InsertTagOptions = {
	userId: string;
	name: string;
};

/** Inserts a `tags` row and returns its id. */
export async function insertTag(options: InsertTagOptions): Promise<number> {
	const [row] = await testDb
		.insert(tags)
		.values({ userId: options.userId, name: options.name })
		.returning({ id: tags.id });

	if (!row) throw new Error("insertTag failed");
	return row.id;
}

/** Links a media item to a tag. */
export async function linkTag(
	mediaItemId: number,
	tagId: number,
): Promise<void> {
	await testDb.insert(mediaItemTags).values({ mediaItemId, tagId });
}

type InsertCreatorOptions = {
	userId: string;
	name: string;
};

/** Inserts a `creators` row and returns its id. */
export async function insertCreator(
	options: InsertCreatorOptions,
): Promise<number> {
	const [row] = await testDb
		.insert(creators)
		.values({ userId: options.userId, name: options.name })
		.returning({ id: creators.id });

	if (!row) throw new Error("insertCreator failed");
	return row.id;
}

/** Links a creator to a media item via `media_item_creators`. */
export async function insertMediaItemCreator(options: {
	mediaItemId: number;
	creatorId: number;
	position?: number;
}): Promise<void> {
	await testDb.insert(mediaItemCreators).values({
		mediaItemId: options.mediaItemId,
		creatorId: options.creatorId,
		position: options.position ?? 0,
	});
}

/** Records an alternate name a creator was previously known under. */
export async function insertCreatorAlias(options: {
	userId: string;
	creatorId: number;
	alias: string;
}): Promise<void> {
	await testDb.insert(creatorAliases).values({
		userId: options.userId,
		creatorId: options.creatorId,
		alias: options.alias,
	});
}

/**
 * Inserts a better-auth `user` row. Only `user_settings` and
 * `next_up_item_order` need one — every other app table stores userId as
 * plain text.
 */
export async function insertUser(userId: string): Promise<void> {
	await testDb.insert(user).values({
		id: userId,
		name: userId,
		email: `${userId}@test.local`,
	});
}

type InsertViewOptions = {
	userId: string;
	name?: string;
	subject?: ViewSubject;
	filters?: FilterAndSortOptions;
	displayOrder?: number;
	groupId?: number;
};

/** Inserts a `views` row and returns its id. */
export async function insertView(options: InsertViewOptions): Promise<number> {
	const [row] = await testDb
		.insert(views)
		.values({
			userId: options.userId,
			name: options.name ?? "Test View",
			subject: options.subject ?? "items",
			filters: options.filters ?? {},
			displayOrder: options.displayOrder ?? 0,
			groupId: options.groupId ?? null,
		})
		.returning({ id: views.id });

	if (!row) throw new Error("insertView failed");
	return row.id;
}

type InsertViewGroupOptions = {
	userId: string;
	name?: string;
	displayOrder?: number;
	isCollapsed?: boolean;
};

/** Inserts a `view_groups` row and returns its id. */
export async function insertViewGroup(
	options: InsertViewGroupOptions,
): Promise<number> {
	const [row] = await testDb
		.insert(viewGroups)
		.values({
			userId: options.userId,
			name: options.name ?? "Test Group",
			displayOrder: options.displayOrder ?? 0,
			isCollapsed: options.isCollapsed ?? false,
		})
		.returning({ id: viewGroups.id });

	if (!row) throw new Error("insertViewGroup failed");
	return row.id;
}

type InsertViewItemOrderOptions = {
	viewId: number;
	mediaItemId: number;
	position: number;
};

/** Places a media item at a position inside a custom-ordered view. */
export async function insertViewItemOrder(
	options: InsertViewItemOrderOptions,
): Promise<void> {
	await testDb.insert(viewItemOrder).values({
		viewId: options.viewId,
		mediaItemId: options.mediaItemId,
		position: options.position,
	});
}

type InsertNextUpItemOrderOptions = {
	userId: string;
	mediaItemId: number;
	position: number;
};

/** Places a media item at a position inside the dashboard's Next Up order. */
export async function insertNextUpItemOrder(
	options: InsertNextUpItemOrderOptions,
): Promise<void> {
	await testDb.insert(nextUpItemOrder).values({
		userId: options.userId,
		mediaItemId: options.mediaItemId,
		position: options.position,
	});
}

type InsertMediaItemRelationOptions = {
	mediaItemIdA: number;
	mediaItemIdB: number;
};

/** Links two media items as related. Does not normalize column order. */
export async function insertMediaItemRelation(
	options: InsertMediaItemRelationOptions,
): Promise<void> {
	await testDb.insert(mediaItemRelations).values({
		mediaItemIdA: options.mediaItemIdA,
		mediaItemIdB: options.mediaItemIdB,
	});
}

type InsertResourceLinkOptions = {
	mediaItemId: number;
	url?: string;
	title?: string;
};

/** Inserts a `media_item_resource_links` row and returns its id. */
export async function insertResourceLink(
	options: InsertResourceLinkOptions,
): Promise<number> {
	const [row] = await testDb
		.insert(mediaItemResourceLinks)
		.values({
			mediaItemId: options.mediaItemId,
			url: options.url ?? "https://example.com/article",
			title: options.title ?? "Test Resource Link",
		})
		.returning({ id: mediaItemResourceLinks.id });

	if (!row) throw new Error("insertResourceLink failed");
	return row.id;
}

type InsertUserSettingsOptions = {
	userId: string;
	defaultLibrarySortBy?: ItemSortField;
	defaultLibrarySortDirection?: SortDirection;
	defaultSeriesSortBy?: SeriesSortField;
	defaultSeriesSortDirection?: SortDirection;
	defaultBookConsumptionMethod?: BookConsumptionMethod;
	defaultMovieConsumptionMethod?: MovieConsumptionMethod;
	defaultTvShowConsumptionMethod?: TvShowConsumptionMethod;
	defaultGamePlatform?: GamePlatform;
	defaultGameControlMethod?: GameControlMethod;
};

const USER_SETTINGS_DEFAULTS = {
	defaultLibrarySortBy: null,
	defaultLibrarySortDirection: null,
	defaultSeriesSortBy: null,
	defaultSeriesSortDirection: null,
	defaultBookConsumptionMethod: null,
	defaultMovieConsumptionMethod: null,
	defaultTvShowConsumptionMethod: null,
	defaultGamePlatform: null,
	defaultGameControlMethod: null,
} satisfies Omit<typeof userSettings.$inferInsert, "userId">;

/** Inserts the caller's one `user_settings` row. Needs `insertUser` first. */
export async function insertUserSettings(
	options: InsertUserSettingsOptions,
): Promise<void> {
	const { userId, ...overrides } = options;
	const providedOverrides = Object.fromEntries(
		Object.entries(overrides).filter(([, value]) => value !== undefined),
	);
	await testDb.insert(userSettings).values({
		userId,
		...USER_SETTINGS_DEFAULTS,
		...providedOverrides,
	});
}
