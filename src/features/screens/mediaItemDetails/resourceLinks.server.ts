import { and, asc, eq } from "drizzle-orm";

import { db } from "#/database/index";
import { mediaItemResourceLinks, mediaItems } from "#/database/schema";

export type ResourceLink = {
	id: number;
	url: string;
	title: string;
};

const TITLE_FETCH_TIMEOUT_MS = 5000;
const TITLE_FETCH_MAX_BYTES = 100_000;

// Blocks literal private/loopback hosts in the URL string. Does not protect
// against DNS rebinding (a public-looking hostname resolving to a private IP
// at fetch time) — accepted for this single-user app.
const PRIVATE_HOSTNAME_PATTERN =
	/^(localhost|0\.0\.0\.0|::1|127\.\d+\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+|192\.168\.\d+\.\d+|169\.254\.\d+\.\d+)$/i;

function isSafeResourceUrl(url: URL): boolean {
	const hasAllowedProtocol =
		url.protocol === "http:" || url.protocol === "https:";
	return hasAllowedProtocol && !PRIVATE_HOSTNAME_PATTERN.test(url.hostname);
}

async function requireOwnedMediaItem(
	mediaItemId: number,
	userId: string,
): Promise<void> {
	const [owned] = await db
		.select({ id: mediaItems.id })
		.from(mediaItems)
		.where(and(eq(mediaItems.id, mediaItemId), eq(mediaItems.userId, userId)));

	if (!owned) throw new Error("Media item not found");
}

async function readBodyUpTo(
	response: Response,
	maxBytes: number,
): Promise<string> {
	const reader = response.body?.getReader();
	if (!reader) return response.text();

	const decoder = new TextDecoder();
	let html = "";
	let bytesRead = 0;
	while (bytesRead < maxBytes) {
		const { done, value } = await reader.read();
		if (done) break;
		bytesRead += value.byteLength;
		html += decoder.decode(value, { stream: true });
	}
	await reader.cancel();
	return html;
}

const HTML_ENTITIES: Record<string, string> = {
	"&amp;": "&",
	"&lt;": "<",
	"&gt;": ">",
	"&quot;": '"',
	"&#39;": "'",
};

function decodeHtmlEntities(text: string): string {
	return text.replace(
		/&(amp|lt|gt|quot|#39);/g,
		(entity) => HTML_ENTITIES[entity] ?? entity,
	);
}

function extractTitle(html: string): string | null {
	const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
	if (!match?.[1]) return null;

	const title = decodeHtmlEntities(match[1]).replace(/\s+/g, " ").trim();
	return title.length > 0 ? title : null;
}

/** Never throws — a failed title fetch must not block adding the link. */
async function fetchPageTitle(url: string): Promise<string | null> {
	try {
		const response = await fetch(url, {
			signal: AbortSignal.timeout(TITLE_FETCH_TIMEOUT_MS),
		});
		if (!response.ok) return null;
		if (!response.headers.get("content-type")?.includes("text/html")) {
			return null;
		}

		const html = await readBodyUpTo(response, TITLE_FETCH_MAX_BYTES);
		return extractTitle(html);
	} catch {
		return null;
	}
}

export async function getResourceLinks(
	mediaItemId: number,
	userId: string,
): Promise<ResourceLink[]> {
	return db
		.select({
			id: mediaItemResourceLinks.id,
			url: mediaItemResourceLinks.url,
			title: mediaItemResourceLinks.title,
		})
		.from(mediaItemResourceLinks)
		.innerJoin(
			mediaItems,
			eq(mediaItems.id, mediaItemResourceLinks.mediaItemId),
		)
		.where(
			and(
				eq(mediaItemResourceLinks.mediaItemId, mediaItemId),
				eq(mediaItems.userId, userId),
			),
		)
		.orderBy(asc(mediaItemResourceLinks.createdAt));
}

export async function addResourceLink(
	mediaItemId: number,
	rawUrl: string,
	userId: string,
): Promise<void> {
	await requireOwnedMediaItem(mediaItemId, userId);

	const url = new URL(rawUrl);
	if (!isSafeResourceUrl(url)) {
		throw new Error("Unsupported or unsafe URL");
	}

	const title = (await fetchPageTitle(url.toString())) ?? url.hostname;

	await db
		.insert(mediaItemResourceLinks)
		.values({ mediaItemId, url: url.toString(), title });
}

export async function removeResourceLink(
	mediaItemId: number,
	resourceLinkId: number,
	userId: string,
): Promise<void> {
	await requireOwnedMediaItem(mediaItemId, userId);

	await db
		.delete(mediaItemResourceLinks)
		.where(
			and(
				eq(mediaItemResourceLinks.id, resourceLinkId),
				eq(mediaItemResourceLinks.mediaItemId, mediaItemId),
			),
		);
}
