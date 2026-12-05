import { SeriesCoverMosaic } from "#/components/SeriesCoverMosaic";
import type { SeriesQuickSwitcherResult } from "../types";

interface SeriesResultRowProps {
	result: SeriesQuickSwitcherResult;
	isHero: boolean;
}

export function SeriesResultRow({ result, isHero }: SeriesResultRowProps) {
	const mosaicSizeClassName = isHero ? "w-11" : "w-7";
	const nameClassName = isHero
		? "font-semibold text-base"
		: "font-medium text-sm";

	return (
		<div className="flex items-center gap-3">
			<SeriesCoverMosaic
				coverItems={result.coverItems}
				className={`aspect-2/3 rounded-sm ${mosaicSizeClassName}`}
			/>
			<div className="min-w-0 flex-1">
				<div className={`truncate ${nameClassName}`}>{result.name}</div>
				<div className="truncate text-xs text-muted-foreground">
					{result.finishedItemCount} of {result.itemCount} finished
				</div>
			</div>
		</div>
	);
}
