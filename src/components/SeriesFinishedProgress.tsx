import { useTranslation } from "react-i18next";

interface SeriesFinishedProgressProps {
	finishedItemCount: number;
	itemCount: number;
}

// Beyond this many items, one segment per item is too fine-grained to read —
// a single continuous bar communicates the same fraction more clearly.
const MAX_SEGMENTS = 10;

export function SeriesFinishedProgress({
	finishedItemCount,
	itemCount,
}: SeriesFinishedProgressProps) {
	const { t } = useTranslation();

	if (itemCount === 0) {
		return null;
	}

	return (
		<div>
			<div
				role="progressbar"
				aria-valuenow={finishedItemCount}
				aria-valuemin={0}
				aria-valuemax={itemCount}
				className="flex gap-1"
			>
				{itemCount > MAX_SEGMENTS ? (
					<div className="h-1.5 flex-1 rounded-full bg-secondary overflow-hidden">
						<div
							className="h-full bg-[#a855f7]"
							style={{ width: `${(finishedItemCount / itemCount) * 100}%` }}
						/>
					</div>
				) : (
					Array.from({ length: itemCount }, (_, index) => (
						<div
							// biome-ignore lint/suspicious/noArrayIndexKey: segments are positional and have no identity other than their index
							key={index}
							className={`h-1.5 flex-1 rounded-full ${
								index < finishedItemCount ? "bg-[#a855f7]" : "bg-secondary"
							}`}
						/>
					))
				)}
			</div>
			<div className="text-xs text-muted-foreground mt-1">
				{t("series.finished")}{" "}
				<span className="text-foreground font-medium">
					{finishedItemCount} / {itemCount}
				</span>
			</div>
		</div>
	);
}
