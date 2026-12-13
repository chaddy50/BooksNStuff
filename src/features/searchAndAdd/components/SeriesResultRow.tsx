import { SeriesCoverMosaic } from "#/components/SeriesCoverMosaic";
import { StatusBadge } from "#/components/StatusBadge";
import { TypeBadge } from "#/components/TypeBadge";
import type { LibrarySeriesResult } from "../types";

interface SeriesResultRowProps {
	result: LibrarySeriesResult;
	isHero: boolean;
}

export function SeriesResultRow({ result }: SeriesResultRowProps) {
	return (
		<div className="flex w-full items-center gap-3">
			<SeriesCoverMosaic
				coverItems={result.coverItems}
				className="w-10 h-14 shrink-0 overflow-hidden rounded"
			/>
			<div className="min-w-0 flex-1">
				<div className="flex items-center gap-1.5">
					<TypeBadge type={result.type} className="shrink-0" />
					<p className="min-w-0 truncate text-sm font-medium text-foreground leading-snug">
						{result.name}
					</p>
				</div>
				{result.creatorName && (
					<p className="truncate text-xs text-muted-foreground leading-snug mt-0.5">
						{result.creatorName}
					</p>
				)}
				<p className="truncate text-xs text-muted-foreground leading-snug mt-0.5">
					{result.finishedItemCount} of {result.itemCount} finished
				</p>
			</div>

			<StatusBadge status={result.status} isOnDarkBackground />
		</div>
	);
}
