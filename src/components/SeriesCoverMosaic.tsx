export interface SeriesMosaicCoverItem {
	coverImageUrl: string | null;
	title: string;
}

interface SeriesCoverMosaicProps {
	coverItems: SeriesMosaicCoverItem[];
	isPodcast?: boolean;
	className?: string;
}

interface MosaicTileProps {
	// null means the slot is a layout filler with no corresponding item,
	// distinct from a real item that simply has no cover (which still has a
	// title to fall back on).
	coverItem: SeriesMosaicCoverItem | null;
	objectFitClassName: string;
	// Required rather than defaulted — a default size class here would sit
	// alongside a caller's own size override (e.g. "w-1/2") in the same class
	// string, and Tailwind resolves conflicting utilities by stylesheet order,
	// not string order, so the two could silently fight instead of the
	// caller's choice winning.
	sizeClassName: string;
}

function MosaicTile({
	coverItem,
	objectFitClassName,
	sizeClassName,
}: MosaicTileProps) {
	if (!coverItem) {
		return <div className={`bg-muted ${sizeClassName}`} />;
	}

	if (!coverItem.coverImageUrl) {
		return (
			<div
				className={`bg-muted flex items-center justify-center px-1 text-center ${sizeClassName}`}
			>
				<span className="text-xs font-medium leading-tight line-clamp-3">
					{coverItem.title}
				</span>
			</div>
		);
	}

	return (
		<img
			src={coverItem.coverImageUrl}
			alt=""
			className={`${objectFitClassName} ${sizeClassName}`}
		/>
	);
}

/**
 * Podcast episodes often all share one show-level cover, which would tile
 * into repeated copies of the same square — collapse those down to a single
 * cover instead of a mosaic. A single real cover with the rest missing isn't
 * a duplicate, just sparse, so this only fires once there are at least two
 * actual covers to compare.
 */
function areAllCoversTheSameImage(
	coverItems: SeriesMosaicCoverItem[],
): boolean {
	const realCovers = coverItems
		.map((coverItem) => coverItem.coverImageUrl)
		.filter((coverImageUrl): coverImageUrl is string => coverImageUrl !== null);
	return realCovers.length >= 2 && new Set(realCovers).size === 1;
}

// One item (or none) isn't enough to tile at all, and repeated copies of
// the same cover don't belong in a grid either — just show the one cover.
function shouldRenderSingleCover(coverItems: SeriesMosaicCoverItem[]): boolean {
	return coverItems.length <= 1 || areAllCoversTheSameImage(coverItems);
}

interface SingleCoverMosaicTileProps {
	coverItem: SeriesMosaicCoverItem | null;
	wrapperClassName: string;
	objectFitClassName: string;
}

function SingleCoverMosaicTile({
	coverItem,
	wrapperClassName,
	objectFitClassName,
}: SingleCoverMosaicTileProps) {
	return (
		// bg-muted only matters once there's an image to letterbox (a
		// contained podcast cover) — MosaicTile already supplies its own
		// bg-muted for the no-cover placeholder, so adding it here too
		// would just double up on that case.
		<div
			className={`${wrapperClassName} ${coverItem?.coverImageUrl ? "bg-muted" : ""}`}
		>
			<MosaicTile
				coverItem={coverItem}
				objectFitClassName={objectFitClassName}
				sizeClassName="w-full h-full"
			/>
		</div>
	);
}

interface MosaicTileLayout {
	coverItem: SeriesMosaicCoverItem | null;
	isSpanning?: boolean;
}

// 2 or 3 covers still tile into the same 2x2 grid as 4, just arranged
// differently so the blank slot(s) don't read as missing data:
//  - 2 covers: diagonal — first top-left, second bottom-right.
//  - 3 covers: first spans the full top row, second and third fill the
//    bottom row normally.
function buildMosaicTileLayout(
	coverItems: SeriesMosaicCoverItem[],
): MosaicTileLayout[] {
	if (coverItems.length === 2) {
		return [
			{ coverItem: coverItems[0] },
			{ coverItem: null },
			{ coverItem: null },
			{ coverItem: coverItems[1] },
		];
	}

	if (coverItems.length === 3) {
		return [
			{ coverItem: coverItems[0], isSpanning: true },
			{ coverItem: coverItems[1] },
			{ coverItem: coverItems[2] },
		];
	}

	return coverItems.map((coverItem) => ({ coverItem }));
}

interface GridMosaicTileProps {
	tile: MosaicTileLayout;
	objectFitClassName: string;
}

function GridMosaicTile({ tile, objectFitClassName }: GridMosaicTileProps) {
	if (tile.isSpanning) {
		return (
			// Spans the full top row for layout purposes, but the tile itself
			// stays a normal tile's width/aspect ratio, centered with blank
			// padding on each side rather than stretched to fill the row.
			<div className="col-span-2 flex justify-center bg-muted">
				<MosaicTile
					coverItem={tile.coverItem}
					objectFitClassName={objectFitClassName}
					sizeClassName="w-1/2 h-full"
				/>
			</div>
		);
	}

	return (
		<MosaicTile
			coverItem={tile.coverItem}
			objectFitClassName={objectFitClassName}
			sizeClassName="w-full h-full"
		/>
	);
}

export function SeriesCoverMosaic({
	coverItems,
	isPodcast = false,
	className,
}: SeriesCoverMosaicProps) {
	// Rounding/clipping is deliberately left to the caller rather than hardcoded
	// here — the card using this mosaic may clip it as part of its own outer
	// shape (e.g. flush against the top of a card) rather than rounding it on
	// its own.
	const wrapperClassName = `shrink-0 ${className ?? ""}`.trim();
	const objectFitClassName = isPodcast ? "object-contain" : "object-fill";

	if (shouldRenderSingleCover(coverItems)) {
		return (
			<SingleCoverMosaicTile
				coverItem={coverItems[0] ?? null}
				wrapperClassName={wrapperClassName}
				objectFitClassName={objectFitClassName}
			/>
		);
	}

	const tiles = buildMosaicTileLayout(coverItems);

	return (
		<div
			className={`${wrapperClassName} bg-background grid grid-cols-2 grid-rows-2 gap-px`}
		>
			{tiles.map((tile, index) => (
				<GridMosaicTile
					// biome-ignore lint/suspicious/noArrayIndexKey: tiles are positional and have no identity other than their index skipcq: JS-0437
					key={index}
					tile={tile}
					objectFitClassName={objectFitClassName}
				/>
			))}
		</div>
	);
}
