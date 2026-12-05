import { Plus } from "lucide-react";
import { useTranslation } from "react-i18next";

interface SearchAndAddRowProps {
	query: string;
}

export function SearchAndAddRow({ query }: SearchAndAddRowProps) {
	const { t } = useTranslation();

	return (
		<div className="flex items-center justify-center gap-2 rounded-md bg-secondary px-3 py-2 text-sm font-semibold text-foreground">
			<Plus className="size-4 text-primary" />
			{t("quickSwitcher.searchAndAdd", { query })}
		</div>
	);
}
