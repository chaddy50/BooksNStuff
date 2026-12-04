import type { MediaItemDetails } from "#/features/screens/mediaItemDetails/mediaItemDetails";
import { MediaItemType } from "#/lib/enums";

interface ArtworkProps {
	mediaItemDetails: MediaItemDetails;
}

export function Artwork(props: ArtworkProps) {
	const { mediaItemDetails } = props;
	return (
		<div className="shrink-0 w-full max-w-40 mx-auto md:mx-0 md:max-w-none md:w-48">
			<div
				className={`${mediaItemDetails.type === MediaItemType.PODCAST ? "aspect-square" : "aspect-2/3"} bg-muted rounded-lg overflow-hidden`}
			>
				{mediaItemDetails.coverImageUrl ? (
					<img
						src={mediaItemDetails.coverImageUrl}
						alt={mediaItemDetails.title}
						className="w-full h-full object-fill"
					/>
				) : (
					<div className="w-full h-full flex items-center justify-center px-1.5 text-center">
						<span className="text-base font-medium leading-tight line-clamp-6">
							{mediaItemDetails.title}
						</span>
					</div>
				)}
			</div>
		</div>
	);
}
