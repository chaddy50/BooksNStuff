import { z } from "zod";

import { mediaTypeEnum } from "#/database/schema";
import type { MediaItemType } from "#/lib/enums";

export type SearchType = "all" | MediaItemType;

/**
 * Runtime schema for the search type. Must live here rather than in
 * mediaItemSearch.server.ts: searchMedia calls it at module scope to build its
 * input validator, and *.server modules are stripped from the client graph — so
 * importing it from there leaves it undefined and throws on import.
 */
export const typeSchema = z.enum([...mediaTypeEnum.enumValues, "all"] as const);
