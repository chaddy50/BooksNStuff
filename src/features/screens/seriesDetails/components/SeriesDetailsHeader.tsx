import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { DetailsHeaderBackdrop } from "#/components/DetailsHeaderBackdrop";
import type { SeriesDetails } from "#/features/screens/seriesDetails/seriesDetails";
import { getSharedCreator } from "#/features/screens/seriesDetails/seriesDetailsHeader";
import { EditSeriesDialog } from "./EditSeriesDialog";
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
	const { t } = useTranslation();
	const sharedCreator = getSharedCreator(seriesDetails.items);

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

					<p className="text-sm flex flex-wrap items-center gap-1.5">
						{sharedCreator && (
							<>
								<Link
									to="/creator/$creatorId"
									params={{ creatorId: String(sharedCreator.id) }}
									className="hover:underline"
								>
									{sharedCreator.name}
								</Link>
								<span className="text-muted-foreground">&middot;</span>
							</>
						)}
						<span className="text-muted-foreground">
							{t("seriesDetails.itemCount", {
								count: seriesDetails.items.length,
							})}
						</span>
					</p>

					<SeriesDetailsHeaderStatus seriesDetails={seriesDetails} />
				</div>
			</div>
		</DetailsHeaderBackdrop>
	);
}
