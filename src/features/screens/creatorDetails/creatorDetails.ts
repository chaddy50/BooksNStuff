import { createServerFn } from "@tanstack/react-start";
import { asc, eq } from "drizzle-orm";
import { z } from "zod";

import { db } from "#/database/index";
import { creators } from "#/database/schema";
import { getLoggedInUser } from "#/features/screens/auth/session";
import {
	createCreator as createCreatorInDatabase,
	deleteCreator as deleteCreatorInDatabase,
	fetchCreatorDetails,
	getCreatorsWithUsage as getCreatorsWithUsageFromDatabase,
	mergeCreators as mergeCreatorsInDatabase,
	renameCreator as renameCreatorInDatabase,
	updateCreatorMetadata as updateCreatorMetadataForUser,
} from "#/features/screens/creatorDetails/creatorDetails.server";

// ---------------------------------------------------------------------------
// Zod schemas
// ---------------------------------------------------------------------------

export const createCreatorInputSchema = z.object({
	name: z.string().trim().min(1),
});

export const renameCreatorInputSchema = z.object({
	creatorId: z.number().int(),
	name: z.string().trim().min(1),
});

/**
 * Equal ids are not rejected here — `mergeCreators` owns that guard, matching
 * `mergeGenresInputSchema`.
 */
export const mergeCreatorsInputSchema = z.object({
	sourceCreatorId: z.number().int(),
	targetCreatorId: z.number().int(),
});

// ---------------------------------------------------------------------------
// Server functions
// ---------------------------------------------------------------------------

export const getCreatorListForUser = createServerFn({ method: "GET" }).handler(
	async () => {
		const user = await getLoggedInUser();
		return db
			.select({ id: creators.id, name: creators.name })
			.from(creators)
			.where(eq(creators.userId, user.id))
			.orderBy(asc(creators.sortName));
	},
);

export const getCreatorDetails = createServerFn({ method: "GET" })
	.inputValidator(z.object({ id: z.number() }))
	.handler(async ({ data: { id } }) => {
		const user = await getLoggedInUser();
		return fetchCreatorDetails(id, user.id);
	});

export type CreatorDetails = Awaited<ReturnType<typeof getCreatorDetails>>;
export type CreatorItem = CreatorDetails["items"][number];

export const updateCreatorMetadata = createServerFn({ method: "POST" })
	.inputValidator(
		z.object({
			creatorId: z.number(),
			name: z.string().min(1),
			biography: z.string().optional(),
		}),
	)
	.handler(async ({ data }) => {
		const user = await getLoggedInUser();
		return updateCreatorMetadataForUser(data, user.id);
	});

export const deleteCreator = createServerFn({ method: "POST" })
	.inputValidator(z.object({ creatorId: z.number() }))
	.handler(async ({ data: { creatorId } }) => {
		const user = await getLoggedInUser();
		await deleteCreatorInDatabase(creatorId, user.id);
	});

export const getCreatorsWithUsage = createServerFn({ method: "GET" }).handler(
	async () => {
		const user = await getLoggedInUser();
		return getCreatorsWithUsageFromDatabase(user.id);
	},
);

export const createCreator = createServerFn({ method: "POST" })
	.inputValidator(createCreatorInputSchema)
	.handler(async ({ data }) => {
		const user = await getLoggedInUser();
		return createCreatorInDatabase(data.name, user.id);
	});

export const renameCreator = createServerFn({ method: "POST" })
	.inputValidator(renameCreatorInputSchema)
	.handler(async ({ data }) => {
		const user = await getLoggedInUser();
		return renameCreatorInDatabase(data.creatorId, data.name, user.id);
	});

export const mergeCreators = createServerFn({ method: "POST" })
	.inputValidator(mergeCreatorsInputSchema)
	.handler(async ({ data }) => {
		const user = await getLoggedInUser();
		await mergeCreatorsInDatabase(
			data.sourceCreatorId,
			data.targetCreatorId,
			user.id,
		);
	});
