import { createFileRoute, isNotFound, redirect } from "@tanstack/react-router";

import { SeriesDetailsScreen } from "#/features/screens/seriesDetails/SeriesDetailsScreen";
import { getSeriesDetails } from "#/features/screens/seriesDetails/seriesDetails";

export const Route = createFileRoute(
	"/_authenticated/_details/series/$seriesId",
)({
	loader: async ({ params }) => {
		try {
			return await getSeriesDetails({
				data: { id: parseInt(params.seriesId, 10) },
			});
		} catch (error) {
			// A deleted-and-gone series has nowhere more useful to land than the
			// dashboard — e.g. deleting its last item cascades to delete the
			// series itself, and going back then re-enters this route.
			if (isNotFound(error)) {
				throw redirect({ to: "/" });
			}
			throw error;
		}
	},
	component: SeriesDetailsScreen,
});
