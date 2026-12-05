import { useTranslation } from "react-i18next";

import { CreatorAvatar } from "#/components/CreatorAvatar";
import type { CreatorQuickSwitcherResult } from "../types";

interface CreatorResultRowProps {
	result: CreatorQuickSwitcherResult;
	isHero: boolean;
}

export function CreatorResultRow({ result, isHero }: CreatorResultRowProps) {
	const { t } = useTranslation();
	const nameClassName = isHero
		? "font-semibold text-base"
		: "font-medium text-sm";
	const metaLine = result.role
		? `${t(`metadata.${result.role}`)} · ${result.itemCount} items`
		: `${result.itemCount} items`;

	return (
		<div className="flex items-center gap-3">
			<CreatorAvatar name={result.name} size={isHero ? "default" : "sm"} />
			<div className="min-w-0 flex-1">
				<div className={`truncate ${nameClassName}`}>{result.name}</div>
				<div className="truncate text-xs text-muted-foreground">{metaLine}</div>
			</div>
		</div>
	);
}
