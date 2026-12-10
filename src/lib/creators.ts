import { createServerFn } from "@tanstack/react-start";
import { asc, eq } from "drizzle-orm";

import { db } from "#/database/index";
import { creators } from "#/database/schema";
import { getLoggedInUser } from "#/features/screens/auth/session";

export const getCreators = createServerFn({ method: "GET" }).handler(
	async () => {
		const user = await getLoggedInUser();
		return db
			.select({ id: creators.id, name: creators.name })
			.from(creators)
			.where(eq(creators.userId, user.id))
			.orderBy(asc(creators.name));
	},
);
