import { Link } from "@tanstack/react-router";
import {
	SeriesCoverMosaic,
	type SeriesMosaicCoverItem,
} from "#/components/SeriesCoverMosaic";
import { SeriesFinishedProgress } from "#/components/SeriesFinishedProgress";
import { StatusBadge } from "#/components/StatusBadge";
import { TypeBadge } from "#/components/TypeBadge";
import { MediaItemStatus, MediaItemType } from "#/lib/enums";

type SeriesCardItem = {
	id: number;
	name: string;
	type: MediaItemType;
	status: MediaItemStatus;
	isComplete: boolean;
	itemCount: number;
	finishedItemCount: number;
	coverItems: SeriesMosaicCoverItem[];
};

interface SeriesCardProps {
	series: SeriesCardItem;
}

/** Dropped takes priority over ongoing-ness — it's a more decisive signal than "we don't know if more are coming". */
function getProgressMarker(
	series: SeriesCardItem,
): "unknown" | "dropped" | null {
	if (series.status === MediaItemStatus.DROPPED) return "dropped";
	if (!series.isComplete) return "unknown";
	return null;
}

export function SeriesCard({ series }: SeriesCardProps) {
	const shouldShowStatusBadge = series.status !== MediaItemStatus.BACKLOG;

	return (
		<Link
			to="/series/$seriesId"
			params={{ seriesId: String(series.id) }}
			className="flex flex-col bg-card border border-border rounded-lg overflow-hidden transition-colors hover:border-foreground/30"
		>
			<div className="relative aspect-2/3 w-full">
				<SeriesCoverMosaic
					coverItems={series.coverItems}
					isPodcast={series.type === MediaItemType.PODCAST}
					className="w-full h-full"
				/>
				<div className="absolute inset-x-0 bottom-0 flex justify-end">
					<div className="flex items-center gap-1.5 mr-1.5 mb-1.5">
						{shouldShowStatusBadge && (
							<StatusBadge status={series.status} isOnDarkBackground />
						)}
						<TypeBadge
							type={series.type}
							className="bg-black/60 text-white backdrop-blur-sm"
						/>
					</div>
				</div>
			</div>
			<div className="p-3">
				<p className="font-medium text-foreground text-sm leading-snug truncate mb-1">
					{series.name}
				</p>
				<SeriesFinishedProgress
					finishedItemCount={series.finishedItemCount}
					itemCount={series.itemCount}
					marker={getProgressMarker(series)}
				/>
			</div>
		</Link>
	);
}
