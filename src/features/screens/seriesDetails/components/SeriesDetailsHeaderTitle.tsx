import { SeriesOngoingBadge } from "#/components/SeriesOngoingBadge";
import { TypeBadge } from "#/components/TypeBadge";
import type { SeriesDetails } from "#/features/screens/seriesDetails/seriesDetails";

interface SeriesDetailsHeaderTitleProps {
	seriesDetails: Pick<SeriesDetails, "name" | "type" | "isOngoing">;
}

export function SeriesDetailsHeaderTitle({
	seriesDetails,
}: SeriesDetailsHeaderTitleProps) {
	return (
		<div className="flex items-center gap-3 flex-wrap pr-10">
			<h1 className="text-3xl font-bold leading-tight">{seriesDetails.name}</h1>
			<TypeBadge type={seriesDetails.type} />
			<SeriesOngoingBadge isOngoing={seriesDetails.isOngoing} />
		</div>
	);
}
