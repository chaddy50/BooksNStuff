import { asc, eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("#/database/index", async () => {
	const { testDb } = await import("#/tests/integration/db");
	return { db: testDb };
});
vi.mock("#/features/screens/auth", () => ({ auth: {} }));

import { type Creator, creators } from "#/database/schema";
import { testDb } from "#/tests/integration/db";
import { insertCreator, truncateAll } from "#/tests/integration/helpers";
import { createCreator } from "../creatorDetails.server";

const USER_A = "user-a";
const USER_B = "user-b";

beforeEach(() => truncateAll());

async function readCreatorRows(userId: string): Promise<Creator[]> {
	return testDb
		.select()
		.from(creators)
		.where(eq(creators.userId, userId))
		.orderBy(asc(creators.name));
}

describe("createCreator", () => {
	it("creates the creator for the caller", async () => {
		expect(await createCreator("Ann Leckie", USER_A)).toEqual({
			status: "ok",
		});

		const rows = await readCreatorRows(USER_A);
		expect(rows.map((row) => row.name)).toEqual(["Ann Leckie"]);
		expect(rows[0]?.biography).toBeNull();
	});

	it("trims surrounding whitespace from the name", async () => {
		expect(await createCreator("  Ann Leckie  ", USER_A)).toEqual({
			status: "ok",
		});

		expect((await readCreatorRows(USER_A)).map((row) => row.name)).toEqual([
			"Ann Leckie",
		]);
	});

	it("reports a name the caller already owns as a conflict", async () => {
		await insertCreator({ userId: USER_A, name: "Ann Leckie" });

		expect(await createCreator("Ann Leckie", USER_A)).toEqual({
			status: "conflict",
		});

		expect((await readCreatorRows(USER_A)).map((row) => row.name)).toEqual([
			"Ann Leckie",
		]);
	});

	it("does not treat a name owned only by another user as a conflict", async () => {
		const otherCreatorId = await insertCreator({
			userId: USER_B,
			name: "Ann Leckie",
		});

		expect(await createCreator("Ann Leckie", USER_A)).toEqual({
			status: "ok",
		});

		const ownRows = await readCreatorRows(USER_A);
		expect(ownRows.map((row) => row.name)).toEqual(["Ann Leckie"]);
		expect(ownRows[0]?.id).not.toBe(otherCreatorId);
	});

	it("rejects a whitespace-only name", async () => {
		await expect(createCreator("   ", USER_A)).rejects.toThrow(
			"Taxonomy name cannot be empty",
		);

		expect(await readCreatorRows(USER_A)).toEqual([]);
	});
});
