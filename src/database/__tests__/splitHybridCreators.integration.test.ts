import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("#/database/index", async () => {
	const { testDb } = await import("#/tests/integration/db");
	return { db: testDb };
});

import { sql } from "drizzle-orm";
import { MediaItemType } from "#/lib/enums";
import { getMediaItemCreators } from "#/lib/queries/mediaItemCreatorsQuery.server";
import { testDb } from "#/tests/integration/db";
import {
	insertCreator,
	insertMediaItem,
	insertMediaItemCreator,
	truncateAll,
} from "#/tests/integration/helpers";

const USER = "test-user";

const MIGRATION_SQL = readFileSync(
	join(process.cwd(), "drizzle/0056_split_hybrid_creators.sql"),
	"utf-8",
);

async function runMigration(): Promise<void> {
	await testDb.execute(sql.raw(MIGRATION_SQL));
}

beforeEach(() => truncateAll());

describe("split_hybrid_creators migration", () => {
	it("splits a hybrid creator into individual creators and relinks the item", async () => {
		const itemId = await insertMediaItem({
			userId: USER,
			type: MediaItemType.BOOK,
		});
		const hybridId = await insertCreator({
			userId: USER,
			name: "John Fletcher, William Shakespeare",
		});
		await insertMediaItemCreator({ mediaItemId: itemId, creatorId: hybridId });
		await testDb.execute(
			sql`UPDATE media_items SET creator_id = ${hybridId} WHERE id = ${itemId}`,
		);

		await runMigration();

		const linkedCreators = await getMediaItemCreators(itemId);
		expect(linkedCreators.map((creator) => creator.name)).toEqual([
			"John Fletcher",
			"William Shakespeare",
		]);

		const { rows: itemRows } = await testDb.execute<{ creator_id: number }>(
			sql`SELECT creator_id FROM media_items WHERE id = ${itemId}`,
		);
		expect(itemRows[0]?.creator_id).toBe(linkedCreators[0]?.id);

		const { rows: hybridRows } = await testDb.execute(
			sql`SELECT id FROM creators WHERE name = ${"John Fletcher, William Shakespeare"}`,
		);
		expect(hybridRows).toHaveLength(0);
	});

	it("reuses an existing creator instead of duplicating it when relinking a second item", async () => {
		const itemA = await insertMediaItem({
			userId: USER,
			type: MediaItemType.BOOK,
		});
		const itemB = await insertMediaItem({
			userId: USER,
			type: MediaItemType.BOOK,
		});
		const hybridId = await insertCreator({
			userId: USER,
			name: "John Fletcher, William Shakespeare",
		});
		await insertMediaItemCreator({ mediaItemId: itemA, creatorId: hybridId });
		await insertMediaItemCreator({ mediaItemId: itemB, creatorId: hybridId });

		await runMigration();

		const creatorsA = await getMediaItemCreators(itemA);
		const creatorsB = await getMediaItemCreators(itemB);
		expect(creatorsA.map((c) => c.id)).toEqual(creatorsB.map((c) => c.id));

		const { rows: johnFletcherRows } = await testDb.execute(
			sql`SELECT id FROM creators WHERE name = ${"John Fletcher"}`,
		);
		expect(johnFletcherRows).toHaveLength(1);
	});
});
