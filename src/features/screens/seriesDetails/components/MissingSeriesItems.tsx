import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { SectionLabel } from "#/components/SectionLabel";
import { Button } from "#/components/ui/button";
import {
	getMissingSeriesItems,
	type MissingSeriesItem,
} from "#/features/screens/seriesDetails/seriesDetails";
import { MediaItemType } from "#/lib/enums";
import { MissingSeriesItemCard } from "./MissingSeriesItemCard";

/**
 * The media types an external provider can enumerate a series for. TV shows and
 * podcasts are absent by design — see FETCH_SERIES_ITEMS_BY_TYPE in
 * missingSeriesItems.server.ts.
 */
const SUPPORTED_TYPES: MediaItemType[] = [
	MediaItemType.BOOK,
	MediaItemType.MOVIE,
	MediaItemType.VIDEO_GAME,
];

// The provider's roster for a series barely changes, so a re-search within the
// same visit should not cost another upstream call.
const MISSING_ITEMS_STALE_TIME = 5 * 60 * 1000;

interface MissingSeriesItemsProps {
	seriesId: number;
	seriesType: MediaItemType;
}

/**
 * The items this series contains that the user has not added yet, fetched
 * only once the user asks for them via the "Search for Items" button — so a
 * user who never clicks it never triggers an external API call.
 */
export function MissingSeriesItems({
	seriesId,
	seriesType,
}: MissingSeriesItemsProps) {
	const { t } = useTranslation();
	const router = useRouter();
	const queryClient = useQueryClient();
	const [hasSearched, setHasSearched] = useState(false);

	const isSupportedType = SUPPORTED_TYPES.includes(seriesType);
	const queryKey = ["missingSeriesItems", seriesId];

	const {
		data: missingItems,
		isLoading,
		isError,
	} = useQuery({
		queryKey,
		queryFn: () => getMissingSeriesItems({ data: { seriesId } }),
		enabled: hasSearched && isSupportedType,
		staleTime: MISSING_ITEMS_STALE_TIME,
	});

	if (!isSupportedType) {
		return null;
	}

	/**
	 * Drops the added item from the cached list instead of refetching — a
	 * refetch would hit the external provider again on every single add — and
	 * invalidates the route so the loader pulls the item into the grid above.
	 */
	async function handleAdded(addedItem: MissingSeriesItem) {
		queryClient.setQueryData<MissingSeriesItem[]>(queryKey, (currentItems) =>
			(currentItems ?? []).filter(
				(candidate) =>
					candidate.externalId !== addedItem.externalId ||
					candidate.externalSource !== addedItem.externalSource,
			),
		);
		await router.invalidate();
	}

	return (
		<div>
			<div className="mb-3">
				<SectionLabel>{t("seriesDetails.missingItems")}</SectionLabel>
				{!hasSearched && (
					<Button
						variant="outline"
						size="sm"
						className="mt-3"
						onClick={() => setHasSearched(true)}
					>
						{t("seriesDetails.searchForItems")}
					</Button>
				)}
			</div>

			{hasSearched &&
				(isLoading ? (
					<p className="text-muted-foreground">
						{t("seriesDetails.missingItemsLoading")}
					</p>
				) : isError ? (
					<p className="text-muted-foreground">
						{t("seriesDetails.missingItemsError")}
					</p>
				) : !missingItems || missingItems.length === 0 ? (
					<p className="text-muted-foreground">
						{t("seriesDetails.missingItemsEmpty")}
					</p>
				) : (
					<div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
						{missingItems.map((item) => (
							<MissingSeriesItemCard
								key={`${item.externalSource}:${item.externalId}`}
								item={item}
								onAdded={handleAdded}
							/>
						))}
					</div>
				))}
		</div>
	);
}
