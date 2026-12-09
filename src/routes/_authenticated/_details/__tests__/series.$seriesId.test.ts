import { isRedirect, notFound } from "@tanstack/react-router";
import { describe, expect, it, vi } from "vitest";

const { getSeriesDetails } = vi.hoisted(() => ({ getSeriesDetails: vi.fn() }));

vi.mock("#/features/screens/seriesDetails/SeriesDetailsScreen", () => ({
	SeriesDetailsScreen: () => null,
}));
vi.mock("#/features/screens/seriesDetails/seriesDetails", () => ({
	getSeriesDetails,
}));

import { Route } from "../series.$seriesId";

type LoaderArgs = Parameters<NonNullable<typeof Route.options.loader>>[0];

function loadSeries(seriesId: string) {
	const loader = Route.options.loader;
	if (!loader) {
		throw new Error("Route declares no loader");
	}
	return loader({ params: { seriesId } } as LoaderArgs);
}

describe("series.$seriesId route loader", () => {
	it("returns the series details on a normal visit", async () => {
		getSeriesDetails.mockResolvedValueOnce({ id: 12, name: "Test Series" });

		const result = await loadSeries("12");

		expect(result).toEqual({ id: 12, name: "Test Series" });
	});

	// Covers the case where deleting the last item in a series cascades to
	// delete the series itself, and the user then lands back on this route
	// (e.g. via the back button) for a series that no longer exists.
	it("redirects to the dashboard instead of showing a not-found screen when the series no longer exists", async () => {
		getSeriesDetails.mockRejectedValueOnce(notFound());

		const error = await loadSeries("999").catch((caught: unknown) => caught);

		expect(isRedirect(error)).toBe(true);
		expect((error as { options: { to: string } }).options.to).toBe("/");
	});
});
