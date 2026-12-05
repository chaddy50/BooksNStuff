import { useTranslation } from "react-i18next";

import type { TitleQuickSwitcherResult } from "../types";

interface TitleResultRowProps {
	result: TitleQuickSwitcherResult;
	isHero: boolean;
}

export function TitleResultRow({ result, isHero }: TitleResultRowProps) {
	const { t } = useTranslation();
	const coverSizeClassName = isHero ? "w-11" : "w-7";
	const titleClassName = isHero
		? "font-semibold text-base"
		: "font-medium text-sm";

	return (
		<div className="flex items-center gap-3">
			<div
				className={`aspect-2/3 bg-muted relative shrink-0 overflow-hidden rounded-sm ${coverSizeClassName}`}
			>
				{result.coverImageUrl ? (
					<img
						src={result.coverImageUrl}
						alt=""
						className="absolute inset-0 h-full w-full object-fill"
					/>
				) : (
					<div className="absolute inset-0 flex items-center justify-center px-1 text-center">
						<span className="line-clamp-3 text-[10px] font-medium leading-tight">
							{result.title}
						</span>
					</div>
				)}
			</div>
			<div className="min-w-0 flex-1">
				<div className={`truncate ${titleClassName}`}>{result.title}</div>
				<div className="truncate text-xs text-muted-foreground">
					{t(`mediaType.${result.type}`)} · {t(`status.${result.status}`)}
				</div>
			</div>
		</div>
	);
}
