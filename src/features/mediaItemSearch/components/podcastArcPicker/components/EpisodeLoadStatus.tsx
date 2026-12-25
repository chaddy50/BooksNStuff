import { useTranslation } from "react-i18next";
import { NoEpisodesHint } from "#/features/mediaItemSearch/components/podcastArcPicker/components/NoEpisodesHint";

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
				<NoEpisodesHint
					loadError={loadError}
					isLoadingEpisodes={isLoadingEpisodes}
					isSubscriberFeedExpanded={isSubscriberFeedExpanded}
					onToggleSubscriberFeedExpanded={onToggleSubscriberFeedExpanded}
					subscriberFeedUrl={subscriberFeedUrl}
					onSubscriberFeedUrlChange={onSubscriberFeedUrlChange}
					onLoadSubscriberFeed={onLoadSubscriberFeed}
				/>
			)}
		</>
	);
}
