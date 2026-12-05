import { Search } from "lucide-react";
import { useTranslation } from "react-i18next";

import { Input } from "#/components/ui/input";
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "#/components/ui/tooltip";
import { useQuickSwitcher } from "#/features/quickSwitcher/useQuickSwitcher";

export function SearchInput() {
	const { t } = useTranslation();
	const { open } = useQuickSwitcher();

	return (
		<Tooltip>
			<TooltipTrigger asChild>
				<div className="relative flex-1 md:flex-initial">
					<Search className="absolute left-2.5 top-1/2 -translate-y-1/2 size-3.5 text-muted-foreground pointer-events-none" />
					<Input
						type="text"
						placeholder="Search..."
						readOnly
						onClick={open}
						onFocus={open}
						className="pl-8 w-full md:w-48 max-md:h-11 cursor-pointer"
					/>
				</div>
			</TooltipTrigger>
			<TooltipContent>{t("quickSwitcher.triggerTooltip")}</TooltipContent>
		</Tooltip>
	);
}
