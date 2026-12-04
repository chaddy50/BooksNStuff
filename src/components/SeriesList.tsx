import { useTranslation } from "react-i18next";

import { SeriesCard } from "#/components/SeriesCard";
import type { SeriesMosaicCoverItem } from "#/components/SeriesCoverMosaic";
import type { MediaItemStatus, MediaItemType } from "#/lib/enums";

interface SeriesListItem {
	id: number;
	name: string;
	type: MediaItemType;
	status: MediaItemStatus;
	isComplete: boolean;
	itemCount: number;
	finishedItemCount: number;
	coverItems: SeriesMosaicCoverItem[];
}

interface SeriesListProps {
	items: SeriesListItem[];
}

export function SeriesList({ items }: SeriesListProps) {
	const { t } = useTranslation();

	if (items.length === 0) {
		return (
			<p className="text-muted-foreground text-center py-12">
				{t("views.empty")}
			</p>
		);
	}

	return (
		<div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
			{items.map((seriesItem) => (
				<SeriesCard key={seriesItem.id} series={seriesItem} />
			))}
		</div>
	);
}
