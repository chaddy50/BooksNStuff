import { Link } from "@tanstack/react-router";
import { Fragment } from "react";
import { useTranslation } from "react-i18next";
import type { SeriesItem } from "#/features/screens/seriesDetails/seriesDetails";
import { getSharedCreators } from "#/features/screens/seriesDetails/seriesDetailsHeader";
import { naturalListSeparator } from "#/lib/utils";

interface SeriesDetailsHeaderMetaProps {
	items: SeriesItem[];
}

export function SeriesDetailsHeaderMeta({
	items,
}: SeriesDetailsHeaderMetaProps) {
	const { t } = useTranslation();
	const sharedCreators = getSharedCreators(items);

	return (
		<p className="text-sm flex flex-wrap items-center gap-1.5">
			{sharedCreators.length > 0 && (
				<>
					<span>
						{sharedCreators.map((creator, index) => (
							<Fragment key={creator.id}>
								{naturalListSeparator(index, sharedCreators.length)}
								<Link
									to="/creator/$creatorId"
									params={{ creatorId: String(creator.id) }}
									className="hover:underline"
								>
									{creator.name}
								</Link>
							</Fragment>
						))}
					</span>
					<span className="text-muted-foreground">&middot;</span>
				</>
			)}
			<span className="text-muted-foreground">
				{t("seriesDetails.itemCount", { count: items.length })}
			</span>
		</p>
	);
}
