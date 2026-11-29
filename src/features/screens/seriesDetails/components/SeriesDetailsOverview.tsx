import { useTranslation } from "react-i18next";
import { ExpandableTextBlock } from "#/components/ExpandableTextBlock";
import { SectionLabel } from "#/components/SectionLabel";
import type { SeriesDetails } from "#/features/screens/seriesDetails/seriesDetails";

interface SeriesDetailsOverviewProps {
	seriesDetails: SeriesDetails;
}

export function SeriesDetailsOverview({
	seriesDetails,
}: SeriesDetailsOverviewProps) {
	const { t } = useTranslation();

	if (!seriesDetails.description) return null;

	return (
		<div>
			<SectionLabel>{t("seriesDetails.details")}</SectionLabel>
			<div className="mt-3">
				<ExpandableTextBlock text={seriesDetails.description} />
			</div>
		</div>
	);
}
