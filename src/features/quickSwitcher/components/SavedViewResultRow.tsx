import { List } from "lucide-react";

import type { ViewQuickSwitcherResult } from "../types";

interface SavedViewResultRowProps {
	result: ViewQuickSwitcherResult;
	isHero: boolean;
}

export function SavedViewResultRow({
	result,
	isHero,
}: SavedViewResultRowProps) {
	const tileSizeClassName = isHero ? "size-11" : "size-7";
	const iconSizeClassName = isHero ? "size-5" : "size-3.5";
	const nameClassName = isHero
		? "font-semibold text-base"
		: "font-medium text-sm";

	return (
		<div className="flex items-center gap-3">
			<div
				className={`flex shrink-0 items-center justify-center rounded-sm bg-secondary text-muted-foreground ${tileSizeClassName}`}
			>
				<List className={iconSizeClassName} />
			</div>
			<div className={`min-w-0 flex-1 truncate ${nameClassName}`}>
				{result.name}
			</div>
		</div>
	);
}
