import { Search } from "lucide-react";
import { useTranslation } from "react-i18next";

import { Button } from "#/components/ui/button";
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "#/components/ui/tooltip";
import { useSearchAndAdd } from "#/features/searchAndAdd/useSearchAndAdd";

export function SearchInput() {
	const { t } = useTranslation();
	const { open } = useSearchAndAdd();

	return (
		<Tooltip>
			<TooltipTrigger asChild>
				<Button
					type="button"
					variant="outline"
					size="icon"
					onClick={open}
					className="max-md:size-11 md:h-9 md:w-48 md:justify-start md:gap-2 md:px-3"
				>
					<Search className="size-3.5 text-muted-foreground" />
					<span className="hidden text-sm font-normal text-muted-foreground md:inline">
						Search...
					</span>
				</Button>
			</TooltipTrigger>
			<TooltipContent>{t("searchAndAdd.triggerTooltip")}</TooltipContent>
		</Tooltip>
	);
}
