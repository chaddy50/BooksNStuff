import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import type { SeriesItem } from "#/features/screens/seriesDetails/seriesDetails";
import { getSharedCreator } from "#/features/screens/seriesDetails/seriesDetailsHeader";

interface SeriesDetailsHeaderMetaProps {
	items: SeriesItem[];
}

export function SeriesDetailsHeaderMeta({
	items,
}: SeriesDetailsHeaderMetaProps) {
	const { t } = useTranslation();
	const sharedCreator = getSharedCreator(items);

	return (
		<p className="text-sm flex flex-wrap items-center gap-1.5">
			{sharedCreator && (
				<>
					<Link
						to="/creator/$creatorId"
						params={{ creatorId: String(sharedCreator.id) }}
						className="hover:underline"
					>
						{sharedCreator.name}
					</Link>
					<span className="text-muted-foreground">&middot;</span>
				</>
			)}
			<span className="text-muted-foreground">
				{t("seriesDetails.itemCount", { count: items.length })}
			</span>
		</p>
	);
}
