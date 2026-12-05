import { type SQL, sql } from "drizzle-orm";
import { mediaItems } from "#/database/schema";

export function buildSeriesItemOrderKeySql(): SQL {
	return sql`COALESCE(
		NULLIF(${mediaItems.metadata}->>'seriesBookNumber', '')::numeric,
		(${mediaItems.metadata}->'episodeNumbers'->>0)::numeric
	)`;
}

export function buildFirstPublishedAtSql(): SQL {
	return sql`CASE
		WHEN pg_input_is_valid(${mediaItems.metadata}->>'firstPublishedAt', 'timestamp')
		THEN (${mediaItems.metadata}->>'firstPublishedAt')::timestamp
		ELSE NULL
	END`;
}

export function buildSeriesItemOrderClauses(): SQL[] {
	return [
		sql`${buildSeriesItemOrderKeySql()} ASC NULLS LAST`,
		sql`${mediaItems.releaseDate} ASC NULLS LAST`,
		sql`${buildFirstPublishedAtSql()} ASC NULLS LAST`,
		sql`${mediaItems.sortTitle} ASC`,
		sql`${mediaItems.id} ASC`,
	];
}
