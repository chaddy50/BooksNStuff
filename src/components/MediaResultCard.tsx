import type { ReactNode } from "react";

import { Details } from "#/features/mediaItemSearch/components/searchResults/searchResult/components/Details";
import { Thumbnail } from "#/features/mediaItemSearch/components/searchResults/searchResult/components/Thumbnail";
import type { MediaItemType } from "#/lib/enums";

interface MediaResultCardProps {
	title: string;
	coverImageUrl: string | undefined;
	creator: string | undefined;
	year: string | undefined;
	series: string | undefined;
	type: MediaItemType;
	action: ReactNode;
}

/**
 * The shared row layout for "a media title, found somewhere" — used for both
 * library results (already owned) and add-candidate results (external
 * search), which must look identical apart from the action slot.
 */
export function MediaResultCard(props: MediaResultCardProps) {
	const { title, coverImageUrl, creator, year, series, type, action } = props;

	return (
		<div className="flex w-full items-center gap-3">
			<Thumbnail url={coverImageUrl} title={title} />

			<Details
				title={title}
				creator={creator}
				year={year}
				series={series}
				type={type}
			/>

			{action}
		</div>
	);
}
