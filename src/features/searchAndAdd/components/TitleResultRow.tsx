import { useTranslation } from "react-i18next";

import { MediaResultCard } from "#/components/MediaResultCard";
import { StatusBadge } from "#/components/StatusBadge";
import { formatReleaseYear } from "#/lib/releaseDate";
import type { LibraryTitleResult } from "../types";

interface TitleResultRowProps {
	result: LibraryTitleResult;
	isHero: boolean;
}

/** Books also carry their position in the series; other types just have a name. */
function getSeriesLabel(result: LibraryTitleResult): string | null {
	if (!result.seriesName) return null;
	if (result.seriesBookNumber) {
		return `${result.seriesName} #${result.seriesBookNumber}`;
	}
	return result.seriesName;
}

export function TitleResultRow({ result }: TitleResultRowProps) {
	const { t } = useTranslation();

	return (
		<MediaResultCard
			title={result.title}
			coverImageUrl={result.coverImageUrl ?? undefined}
			creator={result.creatorName ?? undefined}
			year={formatReleaseYear(result.releaseDate, t) ?? undefined}
			series={getSeriesLabel(result) ?? undefined}
			type={result.type}
			action={<StatusBadge status={result.status} isOnDarkBackground />}
		/>
	);
}
