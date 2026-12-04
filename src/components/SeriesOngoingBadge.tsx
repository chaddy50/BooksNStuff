import { useTranslation } from "react-i18next";

interface SeriesOngoingBadgeProps {
	isOngoing: boolean;
}

export function SeriesOngoingBadge({ isOngoing }: SeriesOngoingBadgeProps) {
	const { t } = useTranslation();

	if (!isOngoing) {
		return null;
	}

	return (
		<span className="text-xs px-2 py-0.5 rounded-full bg-secondary text-secondary-foreground shrink-0">
			{t("seriesDetails.ongoing")}
		</span>
	);
}
