import { ChevronDown } from "lucide-react";
import { useTranslation } from "react-i18next";

export function ShowMoreResultsRow() {
	const { t } = useTranslation();

	return (
		<div className="flex items-center justify-center gap-2 text-sm font-medium text-primary">
			<ChevronDown className="size-4" />
			{t("quickSwitcher.showMoreResults")}
		</div>
	);
}
