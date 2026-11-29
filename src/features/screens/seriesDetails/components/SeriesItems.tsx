import { useTranslation } from "react-i18next";

import { MediaItemCard } from "#/components/MediaItemCard";
import { SectionLabel } from "#/components/SectionLabel";
import type { SeriesItem } from "#/features/screens/seriesDetails/seriesDetails";

interface SeriesItemsProps {
	items: SeriesItem[];
}

export function SeriesItems({ items }: SeriesItemsProps) {
	const { t } = useTranslation();

	return (
		<div>
			<SectionLabel>{t("seriesDetails.items")}</SectionLabel>
			{items.length === 0 ? (
				<p className="text-muted-foreground mt-3">{t("library.empty")}</p>
			) : (
				<div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4 mt-3">
					{items.map((item) => (
						<MediaItemCard
							key={item.id}
							mediaItem={item}
							shouldShowType={false}
						/>
					))}
				</div>
			)}
		</div>
	);
}
