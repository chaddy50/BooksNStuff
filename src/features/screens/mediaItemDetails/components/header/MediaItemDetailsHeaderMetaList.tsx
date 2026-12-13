import { Fragment } from "react";

import { SeriesLink } from "#/components/SeriesLink";
import { CreatorLink } from "#/features/screens/mediaItemDetails/components/metadata/components/CreatorLink";
import type { MediaItemDetails } from "#/features/screens/mediaItemDetails/mediaItemDetails";
import {
	getPrimaryCreatorValue,
	getSeriesLabel,
} from "./mediaItemDetailsHeaderSubline";

interface MediaItemDetailsHeaderMetaListProps {
	mediaItemDetails: MediaItemDetails;
}

/** Joins list items as "A" / "A and B" / "A, B, and C" — the Oxford-comma convention. */
function naturalListSeparator(index: number, total: number): string {
	if (index === 0) return "";
	if (index === total - 1) return total > 2 ? ", and " : " and ";
	return ", ";
}

/**
 * Renders every linked creator (the common case once import/edit keep the
 * join table in sync). Falls back to the single `creatorId`/`creatorName`
 * pair for data that predates the join table, then to plain metadata text
 * for an item with no linked creator at all.
 */
function CreatorListOrPlainText(props: {
	creators: ReadonlyArray<{ id: number; name: string }>;
	creatorId: number | null | undefined;
	fallbackValue: string;
}) {
	const { creators, creatorId, fallbackValue } = props;
	if (creators.length > 0) {
		return (
			<>
				{creators.map((creator, index) => (
					<Fragment key={creator.id}>
						{naturalListSeparator(index, creators.length)}
						<CreatorLink creatorId={creator.id} creatorName={creator.name} />
					</Fragment>
				))}
			</>
		);
	}
	return creatorId ? (
		<CreatorLink creatorId={creatorId} creatorName={fallbackValue} />
	) : (
		<span>{fallbackValue}</span>
	);
}

function SeriesOrPlainText(props: {
	seriesId: number | null | undefined;
	value: string;
}) {
	const { seriesId, value } = props;
	return seriesId ? (
		<SeriesLink seriesId={seriesId} seriesName={value} />
	) : (
		<span>{value}</span>
	);
}

type MetaSegment = { key: string; node: React.ReactNode };

// skipcq: JS-R1005 - a short guard clause plus a prop-building object literal; already extracted from the main component, further splitting would fragment one cohesive decision
function buildCreatorSegment(
	mediaItemDetails: MediaItemDetails,
	creatorValue: string | undefined,
): MetaSegment | null {
	const creators = mediaItemDetails.creators ?? [];
	if (creators.length === 0 && !creatorValue) return null;

	return {
		key: "creator",
		node: (
			<CreatorListOrPlainText
				creators={creators}
				creatorId={mediaItemDetails.creatorId}
				fallbackValue={mediaItemDetails.creatorName ?? creatorValue ?? ""}
			/>
		),
	};
}

function buildSeriesSegment(
	mediaItemDetails: MediaItemDetails,
	seriesLabel: string | undefined,
): MetaSegment | null {
	if (!seriesLabel) return null;

	return {
		key: "series",
		node: (
			<SeriesOrPlainText
				seriesId={mediaItemDetails.seriesId}
				value={seriesLabel}
			/>
		),
	};
}

/** Creator and series only — release year and genre now live in the Overview details list instead. */
export function MediaItemDetailsHeaderMetaList(
	props: MediaItemDetailsHeaderMetaListProps,
) {
	const { mediaItemDetails } = props;

	const creatorValue = getPrimaryCreatorValue(
		mediaItemDetails.type,
		mediaItemDetails.metadata,
	);
	const seriesLabel = getSeriesLabel(
		mediaItemDetails.type,
		mediaItemDetails.metadata,
		mediaItemDetails.seriesName,
	);

	const segments = [
		buildCreatorSegment(mediaItemDetails, creatorValue),
		buildSeriesSegment(mediaItemDetails, seriesLabel),
	].filter((segment): segment is MetaSegment => segment !== null);

	if (segments.length === 0) return null;

	return (
		<p
			className="text-foreground text-sm flex flex-wrap items-baseline gap-x-0"
			data-testid="media-item-details-header-meta-list"
		>
			{segments.map(({ key, node }, index) => {
				const isOwnLine = key === "creator" || key === "series";
				return (
					<Fragment key={key}>
						{index > 0 && !isOwnLine && <span className="mx-1.5">·</span>}
						<span className={isOwnLine ? "basis-full" : undefined}>{node}</span>
					</Fragment>
				);
			})}
		</p>
	);
}
