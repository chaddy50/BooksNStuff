import { useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { SectionLabel } from "#/components/SectionLabel";
import { Button } from "#/components/ui/button";
import type { ExternalSearchResult } from "#/features/mediaItemSearch/api/types";
import { PodcastArcPickerDialog } from "#/features/mediaItemSearch/components/podcastArcPicker/PodcastArcPickerDialog";
import { findPodcastArcSeed } from "#/features/screens/seriesDetails/podcastArcSeed";
import type { SeriesItem } from "#/features/screens/seriesDetails/seriesDetails";
import { MediaItemType } from "#/lib/enums";

interface AddPodcastArcProps {
	seriesType: MediaItemType;
	seriesName: string;
	items: SeriesItem[];
}

export function AddPodcastArc({
	seriesType,
	seriesName,
	items,
}: AddPodcastArcProps) {
	const { t } = useTranslation();
	const router = useRouter();
	const [isPickerOpen, setIsPickerOpen] = useState(false);

	if (seriesType !== MediaItemType.PODCAST) return null;

	const seed = findPodcastArcSeed(items);
	if (!seed) return null;

	// PodcastArcPickerDialog's add mode is built around a live external
	// search hit, but only ever reads title/coverImageUrl/metadata off it —
	// externalId/externalSource are never used, so the podcast this series
	// is already about is adapted into that same shape here instead of
	// re-searching for it.
	const podcastSearchResult: ExternalSearchResult = {
		externalId: "",
		externalSource: "itunes",
		type: MediaItemType.PODCAST,
		title: seriesName,
		coverImageUrl: seed.coverImageUrl,
		metadata: {
			feedUrl: seed.feedUrl,
			creator: seed.creator,
			genres: seed.genres,
		},
	};

	return (
		<div>
			<SectionLabel>{t("seriesDetails.missingItems")}</SectionLabel>
			<Button
				variant="outline"
				size="sm"
				className="mt-3"
				onClick={() => setIsPickerOpen(true)}
			>
				{t("seriesDetails.searchForItems")}
			</Button>
			<PodcastArcPickerDialog
				mode="add"
				isOpen={isPickerOpen}
				onClose={() => setIsPickerOpen(false)}
				podcast={podcastSearchResult}
				onArcsCreated={() => {
					router.invalidate();
				}}
			/>
		</div>
	);
}
