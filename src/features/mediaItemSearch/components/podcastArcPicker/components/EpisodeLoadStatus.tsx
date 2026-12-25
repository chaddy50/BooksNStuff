import { useTranslation } from "react-i18next";
import { SubscriberFeedHint } from "#/features/mediaItemSearch/components/podcastArcPicker/components/SubscriberFeedHint";

interface EpisodeLoadStatusProps {
	isLoadingEpisodes: boolean;
	loadError: string | null;
	hasNoEpisodes: boolean;
	isSubscriberFeedExpanded: boolean;
	onToggleSubscriberFeedExpanded: () => void;
	subscriberFeedUrl: string;
	onSubscriberFeedUrlChange: (value: string) => void;
	onLoadSubscriberFeed: () => void;
}

export function EpisodeLoadStatus({
	isLoadingEpisodes,
	loadError,
	hasNoEpisodes,
	isSubscriberFeedExpanded,
	onToggleSubscriberFeedExpanded,
	subscriberFeedUrl,
	onSubscriberFeedUrlChange,
	onLoadSubscriberFeed,
}: EpisodeLoadStatusProps) {
	const { t } = useTranslation();

	return (
		<>
			{isLoadingEpisodes && (
				<p className="text-sm text-muted-foreground">
					{t("podcast.loadingEpisodes")}
				</p>
			)}

			{loadError && <p className="text-sm text-destructive">{loadError}</p>}

			{!isLoadingEpisodes && hasNoEpisodes && (
				<>
					{!loadError && (
						<p className="text-sm text-muted-foreground">
							{t("podcast.noEpisodes")}
						</p>
					)}
					<SubscriberFeedHint
						isSubscriberFeedExpanded={isSubscriberFeedExpanded}
						onToggleSubscriberFeedExpanded={onToggleSubscriberFeedExpanded}
						subscriberFeedUrl={subscriberFeedUrl}
						onSubscriberFeedUrlChange={onSubscriberFeedUrlChange}
						onLoadSubscriberFeed={onLoadSubscriberFeed}
						isLoadingEpisodes={isLoadingEpisodes}
					/>
				</>
			)}
		</>
	);
}
