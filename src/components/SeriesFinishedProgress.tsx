type SeriesProgressMarker = "unknown" | "dropped" | null;

interface SeriesFinishedProgressProps {
	finishedItemCount: number;
	itemCount: number;
	marker?: SeriesProgressMarker;
}

// Beyond this many items, one segment per item is too fine-grained to read —
// a single continuous bar communicates the same fraction more clearly.
const MAX_SEGMENTS = 10;

const MARKER_GLYPH: Record<Exclude<SeriesProgressMarker, null>, string> = {
	unknown: "?",
	dropped: "X",
};

/**
 * The extra segment representing "there's more we don't know about" (unknown)
 * or "the rest was never going to be finished" (dropped) — always additional
 * to the segments representing actual items, never overlaid on one of them.
 *
 * Sized to match its siblings: an equal flex-1 share alongside discrete item
 * segments, but a small fixed-width notch alongside a continuous bar, where a
 * flex-1 share would be disproportionately large next to a single thin line.
 */
function MarkerSegment({
	marker,
	size,
}: {
	marker: Exclude<SeriesProgressMarker, null>;
	size: "equal" | "small";
}) {
	return (
		<div
			className={`relative h-1.5 rounded-full bg-secondary ${
				size === "small" ? "w-1/4 shrink-0" : "flex-1"
			}`}
		>
			<span className="absolute inset-0 flex items-center justify-center text-[11px] leading-none font-bold text-secondary-foreground">
				{MARKER_GLYPH[marker]}
			</span>
		</div>
	);
}

interface DroppedProgressBarProps {
	finishedItemCount: number;
	itemCount: number;
	marker: Exclude<SeriesProgressMarker, null>;
}

// A dropped series has no further intention of finishing the rest, so the
// bar shows only what was actually finished, not the full item count.
function DroppedProgressBar({
	finishedItemCount,
	itemCount,
	marker,
}: DroppedProgressBarProps) {
	return (
		<div
			role="progressbar"
			aria-valuenow={finishedItemCount}
			aria-valuemin={0}
			aria-valuemax={itemCount}
			className="flex gap-1"
		>
			{finishedItemCount > MAX_SEGMENTS ? (
				<div className="h-1.5 flex-1 rounded-full bg-[#a855f7]" />
			) : (
				Array.from({ length: finishedItemCount }, (_, index) => (
					<div
						// biome-ignore lint/suspicious/noArrayIndexKey: segments are positional and have no identity other than their index
						key={index}
						className="h-1.5 flex-1 rounded-full bg-[#a855f7]"
					/>
				))
			)}
			<MarkerSegment
				marker={marker}
				size={finishedItemCount > MAX_SEGMENTS ? "small" : "equal"}
			/>
		</div>
	);
}

interface ItemProgressBarProps {
	finishedItemCount: number;
	itemCount: number;
	marker: SeriesProgressMarker;
}

function ItemProgressBar({
	finishedItemCount,
	itemCount,
	marker,
}: ItemProgressBarProps) {
	return (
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
			{marker && (
				<MarkerSegment
					marker={marker}
					size={itemCount > MAX_SEGMENTS ? "small" : "equal"}
				/>
			)}
		</div>
	);
}

export function SeriesFinishedProgress({
	finishedItemCount,
	itemCount,
	marker = null,
}: SeriesFinishedProgressProps) {
	if (itemCount === 0) {
		return null;
	}

	if (marker === "dropped") {
		return (
			<DroppedProgressBar
				finishedItemCount={finishedItemCount}
				itemCount={itemCount}
				marker={marker}
			/>
		);
	}

	return (
		<ItemProgressBar
			finishedItemCount={finishedItemCount}
			itemCount={itemCount}
			marker={marker}
		/>
	);
}
