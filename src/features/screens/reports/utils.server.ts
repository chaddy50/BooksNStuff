import { eq, inArray, isNotNull, type SQL, sql } from "drizzle-orm";

import { mediaItemInstances, mediaItems } from "#/database/schema";
import type { MediaItemType } from "#/lib/enums";
import type { ReportDataPoint } from "./types";

/**
 * This file uses the .server.ts convention — it must never be statically
 * imported by client-side code. Import it only from server function handler
 * bodies or other server-only modules.
 */

export { getYearToDateRange } from "./utils";

/**
 * Shared filter conditions for Insights reports scoped to a user's items
 * completed within a date range, with an optional media-type filter.
 */
export function buildCompletedInRangeConditions(
	userId: string,
	startDate: string,
	endDate: string,
	mediaTypes?: MediaItemType[] | null,
): (SQL | undefined)[] {
	const hasTypeFilter = mediaTypes && mediaTypes.length > 0;

	return [
		eq(mediaItems.userId, userId),
		isNotNull(mediaItemInstances.completedAt),
		sql`${mediaItemInstances.completedAt} >= ${startDate}`,
		sql`${mediaItemInstances.completedAt} <= ${endDate}`,
		hasTypeFilter ? inArray(mediaItems.type, mediaTypes) : undefined,
	];
}

/**
 * Builds an ascending array of calendar months from startDate's month through
 * endDate's month, pairing each with its value from the provided rows.
 * Months not present in rows default to 0.
 */
export function buildMonthRange(
	rows: { month: string; value: number }[],
	startDate: string,
	endDate: string,
): ReportDataPoint[] {
	const valueByMonth = new Map(rows.map((r) => [r.month, Number(r.value)]));
	const months: ReportDataPoint[] = [];

	const [startYear, startMonthOneBased] = startDate.split("-").map(Number);
	const [endYear, endMonthOneBased] = endDate.split("-").map(Number);

	let year = startYear;
	let month = startMonthOneBased - 1; // 0-based

	const endMonth = endMonthOneBased - 1; // 0-based

	while (year < endYear || (year === endYear && month <= endMonth)) {
		const key = `${year}-${String(month + 1).padStart(2, "0")}`;
		months.push({ month: key, value: valueByMonth.get(key) ?? 0 });
		month++;
		if (month > 11) {
			month = 0;
			year++;
		}
	}

	return months;
}
