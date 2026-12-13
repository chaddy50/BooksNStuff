import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { typeSchema } from "#/features/mediaItemSearch/types";
import { getLoggedInUser } from "#/features/screens/auth/session";
import { searchLibraryResults } from "#/features/searchAndAdd/searchAndAdd.server";

export const searchLibrary = createServerFn({ method: "GET" })
	.inputValidator(
		z.object({
			query: z.string(),
			type: typeSchema.default("all"),
			isExpanded: z.boolean().optional(),
		}),
	)
	.handler(async ({ data: { query, type, isExpanded } }) => {
		const user = await getLoggedInUser();
		return searchLibraryResults(query, user.id, type, isExpanded);
	});
