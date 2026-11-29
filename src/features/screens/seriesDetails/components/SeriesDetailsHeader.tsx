import { DetailsHeaderBackdrop } from "#/components/DetailsHeaderBackdrop";
import type { SeriesDetails } from "#/features/screens/seriesDetails/seriesDetails";
import { EditSeriesDialog } from "./EditSeriesDialog";
import { SeriesDetailsHeaderMeta } from "./SeriesDetailsHeaderMeta";
import { SeriesDetailsHeaderStatus } from "./SeriesDetailsHeaderStatus";
import { SeriesDetailsHeaderTitle } from "./SeriesDetailsHeaderTitle";

interface SeriesDetailsHeaderProps {
	seriesDetails: SeriesDetails;
	onRequestDelete: () => void;
	isDeleting: boolean;
}

export function SeriesDetailsHeader({
	seriesDetails,
	onRequestDelete,
	isDeleting,
}: SeriesDetailsHeaderProps) {
	return (
		<DetailsHeaderBackdrop>
			<div className="relative">
				<div className="absolute top-0 right-0">
					<EditSeriesDialog
						seriesDetails={seriesDetails}
						onRequestDelete={onRequestDelete}
						isDeleting={isDeleting}
					/>
				</div>

				<div
					className="flex flex-col gap-2"
					data-testid="series-details-identity-column"
				>
					<SeriesDetailsHeaderTitle seriesDetails={seriesDetails} />
					<SeriesDetailsHeaderMeta items={seriesDetails.items} />
					<SeriesDetailsHeaderStatus seriesDetails={seriesDetails} />
				</div>
			</div>
		</DetailsHeaderBackdrop>
	);
}
