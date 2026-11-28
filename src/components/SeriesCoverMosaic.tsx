interface SeriesCoverMosaicProps {
	coverImageUrls: (string | null)[];
	isPodcast?: boolean;
	className?: string;
}

interface MosaicTileProps {
	coverImageUrl: string | null;
	objectFitClassName: string;
	// Required rather than defaulted — a default size class here would sit
	// alongside a caller's own size override (e.g. "w-1/2") in the same class
	// string, and Tailwind resolves conflicting utilities by stylesheet order,
	// not string order, so the two could silently fight instead of the
	// caller's choice winning.
	sizeClassName: string;
}

function MosaicTile({
	coverImageUrl,
	objectFitClassName,
	sizeClassName,
}: MosaicTileProps) {
	if (!coverImageUrl) {
		return <div className={`bg-muted ${sizeClassName}`} />;
	}

	return (
		<img
			src={coverImageUrl}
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
function areAllCoversTheSameImage(coverImageUrls: (string | null)[]): boolean {
	const realCovers = coverImageUrls.filter(
		(coverImageUrl): coverImageUrl is string => coverImageUrl !== null,
	);
	return realCovers.length >= 2 && new Set(realCovers).size === 1;
}

// One item (or none) isn't enough to tile at all, and repeated copies of
// the same cover don't belong in a grid either — just show the one cover.
function shouldRenderSingleCover(coverImageUrls: (string | null)[]): boolean {
	return coverImageUrls.length <= 1 || areAllCoversTheSameImage(coverImageUrls);
}

interface SingleCoverMosaicTileProps {
	coverImageUrl: string | null;
	wrapperClassName: string;
	objectFitClassName: string;
}

function SingleCoverMosaicTile({
	coverImageUrl,
	wrapperClassName,
	objectFitClassName,
}: SingleCoverMosaicTileProps) {
	return (
		// bg-muted only matters once there's an image to letterbox (a
		// contained podcast cover) — MosaicTile already supplies its own
		// bg-muted for the no-cover placeholder, so adding it here too
		// would just double up on that case.
		<div className={`${wrapperClassName} ${coverImageUrl ? "bg-muted" : ""}`}>
			<MosaicTile
				coverImageUrl={coverImageUrl}
				objectFitClassName={objectFitClassName}
				sizeClassName="w-full h-full"
			/>
		</div>
	);
}

interface MosaicTileLayout {
	coverImageUrl: string | null;
	isSpanning?: boolean;
}

// 2 or 3 covers still tile into the same 2x2 grid as 4, just arranged
// differently so the blank slot(s) don't read as missing data:
//  - 2 covers: diagonal — first top-left, second bottom-right.
//  - 3 covers: first spans the full top row, second and third fill the
//    bottom row normally.
function buildMosaicTileLayout(
	coverImageUrls: (string | null)[],
): MosaicTileLayout[] {
	if (coverImageUrls.length === 2) {
		return [
			{ coverImageUrl: coverImageUrls[0] },
			{ coverImageUrl: null },
			{ coverImageUrl: null },
			{ coverImageUrl: coverImageUrls[1] },
		];
	}

	if (coverImageUrls.length === 3) {
		return [
			{ coverImageUrl: coverImageUrls[0], isSpanning: true },
			{ coverImageUrl: coverImageUrls[1] },
			{ coverImageUrl: coverImageUrls[2] },
		];
	}

	return coverImageUrls.map((coverImageUrl) => ({ coverImageUrl }));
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
					coverImageUrl={tile.coverImageUrl}
					objectFitClassName={objectFitClassName}
					sizeClassName="w-1/2 h-full"
				/>
			</div>
		);
	}

	return (
		<MosaicTile
			coverImageUrl={tile.coverImageUrl}
			objectFitClassName={objectFitClassName}
			sizeClassName="w-full h-full"
		/>
	);
}

export function SeriesCoverMosaic({
	coverImageUrls,
	isPodcast = false,
	className,
}: SeriesCoverMosaicProps) {
	// Rounding/clipping is deliberately left to the caller rather than hardcoded
	// here — the card using this mosaic may clip it as part of its own outer
	// shape (e.g. flush against the top of a card) rather than rounding it on
	// its own.
	const wrapperClassName = `shrink-0 ${className ?? ""}`.trim();
	const objectFitClassName = isPodcast ? "object-contain" : "object-fill";

	if (shouldRenderSingleCover(coverImageUrls)) {
		return (
			<SingleCoverMosaicTile
				coverImageUrl={coverImageUrls[0] ?? null}
				wrapperClassName={wrapperClassName}
				objectFitClassName={objectFitClassName}
			/>
		);
	}

	const tiles = buildMosaicTileLayout(coverImageUrls);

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
