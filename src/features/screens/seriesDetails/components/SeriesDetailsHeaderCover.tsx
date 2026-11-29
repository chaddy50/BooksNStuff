import { SeriesCoverMosaic } from "#/components/SeriesCoverMosaic";
import type { SeriesItem } from "#/features/screens/seriesDetails/seriesDetails";
import { getCoverImageUrls } from "#/features/screens/seriesDetails/seriesDetailsHeader";
import { MediaItemType } from "#/lib/enums";

interface SeriesDetailsHeaderCoverProps {
	items: SeriesItem[];
	type: MediaItemType;
}

export function SeriesDetailsHeaderCover({
	items,
	type,
}: SeriesDetailsHeaderCoverProps) {
	const isPodcast = type === MediaItemType.PODCAST;

	return (
		<div className="shrink-0 w-full max-w-40 mx-auto md:mx-0 md:max-w-none md:w-48">
			<div
				className={`${isPodcast ? "aspect-square" : "aspect-2/3"} bg-muted rounded-lg overflow-hidden`}
			>
				<SeriesCoverMosaic
					coverImageUrls={getCoverImageUrls(items)}
					isPodcast={isPodcast}
					className="w-full h-full"
				/>
			</div>
		</div>
	);
}
