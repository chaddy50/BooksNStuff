import { describe, expect, it } from "vitest";

import {
	createCreatorInputSchema,
	mergeCreatorsInputSchema,
	renameCreatorInputSchema,
} from "../creatorDetails";

describe("renameCreatorInputSchema", () => {
	it("accepts a valid input and trims the name", () => {
		expect(
			renameCreatorInputSchema.parse({ creatorId: 1, name: "  Ann Leckie " }),
		).toEqual({ creatorId: 1, name: "Ann Leckie" });
	});

	it("rejects a non-integer creatorId", () => {
		expect(
			renameCreatorInputSchema.safeParse({ creatorId: 1.5, name: "Ann Leckie" })
				.success,
		).toBe(false);
	});

	it("rejects a missing name", () => {
		expect(renameCreatorInputSchema.safeParse({ creatorId: 1 }).success).toBe(
			false,
		);
	});
});

/**
 * Equal ids are deliberately absent here — `mergeCreators` owns that guard, so
 * the schema only has to pin the shape.
 */
describe("mergeCreatorsInputSchema", () => {
	it("accepts two integer ids", () => {
		expect(
			mergeCreatorsInputSchema.parse({
				sourceCreatorId: 1,
				targetCreatorId: 2,
			}),
		).toEqual({ sourceCreatorId: 1, targetCreatorId: 2 });
	});

	it("rejects a non-integer sourceCreatorId", () => {
		expect(
			mergeCreatorsInputSchema.safeParse({
				sourceCreatorId: 1.5,
				targetCreatorId: 2,
			}).success,
		).toBe(false);
	});

	it("rejects a missing targetCreatorId", () => {
		expect(
			mergeCreatorsInputSchema.safeParse({ sourceCreatorId: 1 }).success,
		).toBe(false);
	});
});

/**
 * Create and rename share the same name rules — running them through one
 * table keeps the two from drifting apart.
 */
describe.each([
	["createCreatorInputSchema", createCreatorInputSchema, {}],
	["renameCreatorInputSchema", renameCreatorInputSchema, { creatorId: 1 }],
] as const)("%s name rules", (_schemaName, schema, baseInput) => {
	it("trims surrounding whitespace", () => {
		const result = schema.parse({ ...baseInput, name: "  Ann Leckie " });
		expect(result.name).toBe("Ann Leckie");
	});

	it("rejects an empty name", () => {
		expect(schema.safeParse({ ...baseInput, name: "" }).success).toBe(false);
	});

	it("rejects a whitespace-only name", () => {
		expect(schema.safeParse({ ...baseInput, name: "   " }).success).toBe(false);
	});
});
