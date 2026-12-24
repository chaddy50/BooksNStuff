import { and, eq, sql } from "drizzle-orm";

import { db } from "#/database/index";
import { genres, mediaItemInstances, mediaItems } from "#/database/schema";
import type { MediaItemType } from "#/lib/enums";
import type { AverageScoreDataPoint } from "../types";
import { buildCompletedInRangeConditions } from "../utils.server";

export async function fetchAverageScoreByGenre(
	userId: string,
	startDate: string,
	endDate: string,
	mediaTypes?: MediaItemType[] | null,
): Promise<AverageScoreDataPoint[]> {
	const rows = await db
		.select({
			genre: genres.name,
			value: sql<number>`ROUND(AVG(${mediaItemInstances.rating}::float)::numeric, 1)`,
			count: sql<number>`COUNT(${mediaItemInstances.id})`,
		})
		.from(mediaItemInstances)
		.innerJoin(mediaItems, eq(mediaItemInstances.mediaItemId, mediaItems.id))
		.innerJoin(genres, eq(mediaItems.genreId, genres.id))
		.where(
			and(
				...buildCompletedInRangeConditions(
					userId,
					startDate,
					endDate,
					mediaTypes,
				),
				// A cleared rating is stored as 0 (not NULL) by the instance editor,
				// so it must be excluded here too or it drags the average toward zero.
				sql`${mediaItemInstances.rating} > 0`,
			),
		)
		.groupBy(genres.name)
		.orderBy(sql`AVG(${mediaItemInstances.rating}::float) DESC`);

	return rows.map((row) => ({
		genre: row.genre,
		value: Number(row.value),
		count: Number(row.count),
	}));
}
