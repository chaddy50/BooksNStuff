import { useTranslation } from "react-i18next";

import type { MissingSeriesItem } from "#/features/screens/seriesDetails/seriesDetails";
import { MissingSeriesItemCard } from "./MissingSeriesItemCard";

interface MissingSeriesItemsResultsProps {
	isLoading: boolean;
	isError: boolean;
	missingItems: MissingSeriesItem[] | undefined;
	onAdded: (item: MissingSeriesItem) => void;
}

export function MissingSeriesItemsResults({
	isLoading,
	isError,
	missingItems,
	onAdded,
}: MissingSeriesItemsResultsProps) {
	const { t } = useTranslation();

	if (isLoading) {
		return (
			<p className="text-muted-foreground">
				{t("seriesDetails.missingItemsLoading")}
			</p>
		);
	}

	if (isError) {
		return (
			<p className="text-muted-foreground">
				{t("seriesDetails.missingItemsError")}
			</p>
		);
	}

	if (!missingItems || missingItems.length === 0) {
		return (
			<p className="text-muted-foreground">
				{t("seriesDetails.missingItemsEmpty")}
			</p>
		);
	}

	return (
		<div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
			{missingItems.map((item) => (
				<MissingSeriesItemCard
					key={`${item.externalSource}:${item.externalId}`}
					item={item}
					onAdded={onAdded}
				/>
			))}
		</div>
	);
}
