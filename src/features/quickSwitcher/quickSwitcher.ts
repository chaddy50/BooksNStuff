import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { searchQuickSwitcherResults } from "#/features/quickSwitcher/quickSwitcher.server";
import { getLoggedInUser } from "#/features/screens/auth/session";

export const searchQuickSwitcher = createServerFn({ method: "GET" })
	.inputValidator(z.object({ query: z.string() }))
	.handler(async ({ data: { query } }) => {
		const user = await getLoggedInUser();
		return searchQuickSwitcherResults(query, user.id);
	});
