import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { DetailsHeaderBackdrop } from "#/components/DetailsHeaderBackdrop";
import { SeriesCompletionBadge } from "#/components/SeriesCompletionBadge";
import { TypeBadge } from "#/components/TypeBadge";
import type { SeriesDetails } from "#/features/screens/seriesDetails/seriesDetails";
import { getSharedCreator } from "#/features/screens/seriesDetails/seriesDetailsHeader";
import { EditSeriesDialog } from "./EditSeriesDialog";
import { SeriesDetailsHeaderCover } from "./SeriesDetailsHeaderCover";
import { SeriesDetailsHeaderStatus } from "./SeriesDetailsHeaderStatus";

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

				<div className="flex flex-col md:flex-row gap-5">
					<SeriesDetailsHeaderCover
						items={seriesDetails.items}
						type={seriesDetails.type}
					/>

					<div
						className="flex flex-col gap-2 flex-1 min-w-0 pr-10"
						data-testid="series-details-identity-column"
					>
						<div className="flex items-center gap-3 flex-wrap">
							<h1 className="text-3xl font-bold leading-tight">
								{seriesDetails.name}
							</h1>
							<TypeBadge type={seriesDetails.type} />
							<SeriesCompletionBadge isComplete={seriesDetails.isComplete} />
						</div>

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
			</div>
		</DetailsHeaderBackdrop>
	);
}
