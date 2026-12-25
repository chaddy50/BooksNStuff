import { useTranslation } from "react-i18next";
import { Button } from "#/components/ui/button";

interface QueueActionButtonsProps {
	availableEpisodesCount: number;
	selectedCount: number;
	onAddAllRemaining: () => void;
	onQueueSelected: () => void;
	onQueueSelectedIndividually: () => void;
}

export function QueueActionButtons({
	availableEpisodesCount,
	selectedCount,
	onAddAllRemaining,
	onQueueSelected,
	onQueueSelectedIndividually,
}: QueueActionButtonsProps) {
	const { t } = useTranslation();

	return (
		<div className="flex flex-col gap-2">
			{availableEpisodesCount > 0 && (
				<Button
					type="button"
					size="sm"
					variant="outline"
					onClick={onAddAllRemaining}
				>
					{t("podcast.addAllRemaining", { count: availableEpisodesCount })}
				</Button>
			)}
			{selectedCount > 0 &&
				(selectedCount === 1 ? (
					<Button
						type="button"
						size="sm"
						variant="outline"
						onClick={onQueueSelected}
					>
						{t("podcast.addSelectedAsArc")}
					</Button>
				) : (
					<>
						<Button
							type="button"
							size="sm"
							variant="outline"
							onClick={onQueueSelected}
						>
							{t("podcast.groupSelectedIntoArc", { count: selectedCount })}
						</Button>
						<Button
							type="button"
							size="sm"
							variant="outline"
							onClick={onQueueSelectedIndividually}
						>
							{t("podcast.addSelectedAsIndividualArcs", {
								count: selectedCount,
							})}
						</Button>
					</>
				))}
		</div>
	);
}
