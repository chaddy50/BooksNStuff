import { useTranslation } from "react-i18next";
import { SubscriberFeedHint } from "#/features/mediaItemSearch/components/podcastArcPicker/components/SubscriberFeedHint";

interface NoEpisodesHintProps {
	loadError: string | null;
	isLoadingEpisodes: boolean;
	isSubscriberFeedExpanded: boolean;
	onToggleSubscriberFeedExpanded: () => void;
	subscriberFeedUrl: string;
	onSubscriberFeedUrlChange: (value: string) => void;
	onLoadSubscriberFeed: () => void;
}

export function NoEpisodesHint({
	loadError,
	isLoadingEpisodes,
	isSubscriberFeedExpanded,
	onToggleSubscriberFeedExpanded,
	subscriberFeedUrl,
	onSubscriberFeedUrlChange,
	onLoadSubscriberFeed,
}: NoEpisodesHintProps) {
	const { t } = useTranslation();

	return (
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
	);
}
