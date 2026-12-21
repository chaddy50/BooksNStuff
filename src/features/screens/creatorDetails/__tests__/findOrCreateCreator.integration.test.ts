import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("#/database/index", async () => {
	const { testDb } = await import("#/tests/integration/db");
	return { db: testDb };
});
vi.mock("#/features/screens/auth", () => ({ auth: {} }));

import { eq } from "drizzle-orm";

import { creators } from "#/database/schema";
import { testDb } from "#/tests/integration/db";
import {
	insertCreator,
	insertCreatorAlias,
	truncateAll,
} from "#/tests/integration/helpers";
import { findOrCreateCreator } from "../creatorDetails.server";

const USER = "test-user";

beforeEach(() => truncateAll());

describe("findOrCreateCreator", () => {
	it("inserts a new creator and returns its id when none exists", async () => {
		const creatorId = await findOrCreateCreator(
			"Frank Herbert",
			USER,
			"Born in 1920...",
		);

		const [row] = await testDb
			.select()
			.from(creators)
			.where(eq(creators.id, creatorId));

		expect(row?.name).toBe("Frank Herbert");
		expect(row?.biography).toBe("Born in 1920...");
		expect(row?.userId).toBe(USER);
	});

	it("returns the existing id without creating a duplicate when creator already exists", async () => {
		const existingId = await insertCreator({
			userId: USER,
			name: "Frank Herbert",
		});

		const returnedId = await findOrCreateCreator("Frank Herbert", USER, null);

		expect(returnedId).toBe(existingId);

		const allRows = await testDb.select().from(creators);
		expect(allRows).toHaveLength(1);
	});

	it("backfills biography when creator exists with null biography and a new biography is provided", async () => {
		const existingId = await insertCreator({
			userId: USER,
			name: "Frank Herbert",
		});

		await findOrCreateCreator("Frank Herbert", USER, "Born in 1920...");

		const [row] = await testDb
			.select({ biography: creators.biography })
			.from(creators)
			.where(eq(creators.id, existingId));

		expect(row?.biography).toBe("Born in 1920...");
	});

	it("does not overwrite an existing biography", async () => {
		const existingId = await insertCreator({
			userId: USER,
			name: "Frank Herbert",
		});
		await testDb
			.update(creators)
			.set({ biography: "Original bio" })
			.where(eq(creators.id, existingId));

		await findOrCreateCreator("Frank Herbert", USER, "New bio");

		const [row] = await testDb
			.select({ biography: creators.biography })
			.from(creators)
			.where(eq(creators.id, existingId));

		expect(row?.biography).toBe("Original bio");
	});

	it("resolves an aliased name to the surviving creator instead of inserting a new row", async () => {
		const survivingId = await insertCreator({
			userId: USER,
			name: "Lucy Maud Montgomery",
		});
		await insertCreatorAlias({
			userId: USER,
			creatorId: survivingId,
			alias: "L. M. Montgomery",
		});

		const returnedId = await findOrCreateCreator(
			"L. M. Montgomery",
			USER,
			null,
		);

		expect(returnedId).toBe(survivingId);
		const allRows = await testDb.select().from(creators);
		expect(allRows).toHaveLength(1);
	});

	it("prefers an exact name match over an alias pointing elsewhere", async () => {
		const aliasTargetId = await insertCreator({
			userId: USER,
			name: "Alias Target",
		});
		await insertCreatorAlias({
			userId: USER,
			creatorId: aliasTargetId,
			alias: "Distinct Person",
		});
		const distinctPersonId = await insertCreator({
			userId: USER,
			name: "Distinct Person",
		});

		const returnedId = await findOrCreateCreator("Distinct Person", USER, null);

		expect(returnedId).toBe(distinctPersonId);
	});

	it("does not write a biography when resolving through an alias", async () => {
		const survivingId = await insertCreator({
			userId: USER,
			name: "Lucy Maud Montgomery",
		});
		await insertCreatorAlias({
			userId: USER,
			creatorId: survivingId,
			alias: "L. M. Montgomery",
		});

		await findOrCreateCreator("L. M. Montgomery", USER, "Some biography");

		const [row] = await testDb
			.select({ biography: creators.biography })
			.from(creators)
			.where(eq(creators.id, survivingId));
		expect(row?.biography).toBeNull();
	});
});
