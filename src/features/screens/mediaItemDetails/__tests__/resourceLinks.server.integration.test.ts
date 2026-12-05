import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// Redirect all db calls to the test database.
vi.mock("#/database/index", async () => {
	const { testDb } = await import("#/tests/integration/db");
	return { db: testDb };
});

import { eq } from "drizzle-orm";
import { mediaItemResourceLinks, mediaItems } from "#/database/schema";
import { MediaItemType } from "#/lib/enums";
import { testDb } from "#/tests/integration/db";
import {
	insertMediaItem,
	insertResourceLink,
	truncateAll,
} from "#/tests/integration/helpers";
import {
	addResourceLink,
	getResourceLinks,
	removeResourceLink,
} from "../resourceLinks.server";

function htmlResponse(html: string, { contentType = "text/html" } = {}) {
	return new Response(html, {
		status: 200,
		headers: { "content-type": contentType },
	});
}

function stubFetchOnce(response: Response) {
	const fetchMock = vi.fn().mockResolvedValueOnce(response);
	vi.stubGlobal("fetch", fetchMock);
	return fetchMock;
}

function stubFetchToRejectOnce(error: Error) {
	const fetchMock = vi.fn().mockRejectedValueOnce(error);
	vi.stubGlobal("fetch", fetchMock);
	return fetchMock;
}

const USER_A = "user-a";
const USER_B = "user-b";

beforeEach(() => truncateAll());

afterEach(() => {
	vi.unstubAllGlobals();
});

function insertItem(userId: string) {
	return insertMediaItem({ userId, type: MediaItemType.BOOK });
}

describe("getResourceLinks", () => {
	it("returns only the requesting user's links for that media item, oldest first", async () => {
		const bookA = await insertItem(USER_A);
		const bookB = await insertItem(USER_B);
		const firstLinkId = await insertResourceLink({
			mediaItemId: bookA,
			url: "https://example.com/first",
			title: "First",
		});
		const secondLinkId = await insertResourceLink({
			mediaItemId: bookA,
			url: "https://example.com/second",
			title: "Second",
		});
		await insertResourceLink({ mediaItemId: bookB, title: "Not mine" });

		const links = await getResourceLinks(bookA, USER_A);

		expect(links.map((link) => link.id)).toEqual([firstLinkId, secondLinkId]);
	});
});

describe("addResourceLink", () => {
	it("stores the fetched page's <title> as the link's title", async () => {
		const book = await insertItem(USER_A);
		stubFetchOnce(
			htmlResponse(
				"<html><head><title>Why Mr. Darcy Still Works</title></head></html>",
			),
		);

		await addResourceLink(book, "https://newyorker.com/darcy", USER_A);

		const [link] = await getResourceLinks(book, USER_A);
		expect(link?.title).toBe("Why Mr. Darcy Still Works");
		expect(link?.url).toBe("https://newyorker.com/darcy");
	});

	it("falls back to the hostname as the title when the fetch fails", async () => {
		const book = await insertItem(USER_A);
		stubFetchToRejectOnce(new Error("network error"));

		await addResourceLink(book, "https://thehistoryblog.com/bath", USER_A);

		const [link] = await getResourceLinks(book, USER_A);
		expect(link?.title).toBe("thehistoryblog.com");
	});

	it("falls back to the hostname as the title when the response isn't HTML", async () => {
		const book = await insertItem(USER_A);
		stubFetchOnce(
			new Response("{}", {
				status: 200,
				headers: { "content-type": "application/json" },
			}),
		);

		await addResourceLink(book, "https://thehistoryblog.com/bath", USER_A);

		const [link] = await getResourceLinks(book, USER_A);
		expect(link?.title).toBe("thehistoryblog.com");
	});

	it("rejects a non-http(s) URL without inserting anything or fetching it", async () => {
		const book = await insertItem(USER_A);
		const fetchMock = vi.fn();
		vi.stubGlobal("fetch", fetchMock);

		await expect(
			addResourceLink(book, "ftp://example.com/file", USER_A),
		).rejects.toThrow();

		expect(await getResourceLinks(book, USER_A)).toEqual([]);
		expect(fetchMock).not.toHaveBeenCalled();
	});

	it("rejects a URL pointing at a private/loopback host without inserting anything or fetching it", async () => {
		const book = await insertItem(USER_A);
		const fetchMock = vi.fn();
		vi.stubGlobal("fetch", fetchMock);

		await expect(
			addResourceLink(book, "http://127.0.0.1:8080/admin", USER_A),
		).rejects.toThrow();

		expect(await getResourceLinks(book, USER_A)).toEqual([]);
		expect(fetchMock).not.toHaveBeenCalled();
	});
});

describe("removeResourceLink", () => {
	it("deletes the link", async () => {
		const book = await insertItem(USER_A);
		const linkId = await insertResourceLink({ mediaItemId: book });

		await removeResourceLink(book, linkId, USER_A);

		expect(await getResourceLinks(book, USER_A)).toEqual([]);
	});

	it("is a no-op for a link belonging to a media item the user doesn't own", async () => {
		const book = await insertItem(USER_A);
		const linkId = await insertResourceLink({ mediaItemId: book });

		await expect(removeResourceLink(book, linkId, USER_B)).rejects.toThrow();

		expect(await getResourceLinks(book, USER_A)).toHaveLength(1);
	});
});

describe("cascading delete", () => {
	it("removes a media item's resource links when the media item itself is deleted", async () => {
		const book = await insertItem(USER_A);
		await insertResourceLink({ mediaItemId: book });

		await testDb.delete(mediaItems).where(eq(mediaItems.id, book));

		const remaining = await testDb
			.select()
			.from(mediaItemResourceLinks)
			.where(eq(mediaItemResourceLinks.mediaItemId, book));
		expect(remaining).toEqual([]);
	});
});
