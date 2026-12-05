import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { getLoggedInUser } from "#/features/screens/auth/session";
import {
	addResourceLink as addResourceLinkInDatabase,
	type getResourceLinks as getResourceLinksFromDatabase,
	removeResourceLink as removeResourceLinkInDatabase,
} from "#/features/screens/mediaItemDetails/resourceLinks.server";

export type ResourceLink = Awaited<
	ReturnType<typeof getResourceLinksFromDatabase>
>[number];

export const addResourceLink = createServerFn({ method: "POST" })
	.inputValidator(
		z.object({
			mediaItemId: z.number().int(),
			url: z.string().url(),
		}),
	)
	.handler(async ({ data }) => {
		const user = await getLoggedInUser();
		await addResourceLinkInDatabase(data.mediaItemId, data.url, user.id);
	});

export const removeResourceLink = createServerFn({ method: "POST" })
	.inputValidator(
		z.object({
			mediaItemId: z.number().int(),
			resourceLinkId: z.number().int(),
		}),
	)
	.handler(async ({ data }) => {
		const user = await getLoggedInUser();
		await removeResourceLinkInDatabase(
			data.mediaItemId,
			data.resourceLinkId,
			user.id,
		);
	});
