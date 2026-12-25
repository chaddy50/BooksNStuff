import { useTranslation } from "react-i18next";
import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";

interface SubscriberFeedHintProps {
	isSubscriberFeedExpanded: boolean;
	onToggleSubscriberFeedExpanded: () => void;
	subscriberFeedUrl: string;
	onSubscriberFeedUrlChange: (value: string) => void;
	onLoadSubscriberFeed: () => void;
	isLoadingEpisodes: boolean;
}

export function SubscriberFeedHint({
	isSubscriberFeedExpanded,
	onToggleSubscriberFeedExpanded,
	subscriberFeedUrl,
	onSubscriberFeedUrlChange,
	onLoadSubscriberFeed,
	isLoadingEpisodes,
}: SubscriberFeedHintProps) {
	const { t } = useTranslation();

	return (
		<div className="flex flex-col gap-1.5">
			{!isSubscriberFeedExpanded && (
				<p className="text-xs text-amber-600 dark:text-amber-400">
					{t("podcast.fewEpisodesHint")}
				</p>
			)}
			<button
				type="button"
				onClick={onToggleSubscriberFeedExpanded}
				className="text-xs underline text-left w-fit text-amber-600 dark:text-amber-400 font-medium"
			>
				{isSubscriberFeedExpanded
					? t("podcast.hideSubscriberFeed")
					: t("podcast.useSubscriberFeed")}
			</button>
			{isSubscriberFeedExpanded && (
				<div className="flex gap-2">
					<Input
						value={subscriberFeedUrl}
						onChange={(e) => onSubscriberFeedUrlChange(e.target.value)}
						onKeyDown={(e) => {
							if (e.key === "Enter") {
								onLoadSubscriberFeed();
							}
						}}
						placeholder={t("podcast.subscriberFeedPlaceholder")}
					/>
					<Button
						type="button"
						size="sm"
						variant="outline"
						onClick={onLoadSubscriberFeed}
						disabled={!subscriberFeedUrl.trim() || isLoadingEpisodes}
					>
						{t("podcast.loadEpisodes")}
					</Button>
				</div>
			)}
		</div>
	);
}
