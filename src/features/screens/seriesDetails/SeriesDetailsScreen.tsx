import { getRouteApi, useRouter } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";

import { DeleteConfirmationDialog } from "#/components/DeleteConfirmationDialog";
import { useDeleteConfirmation } from "#/components/hooks/useDeleteConfirmation";
import { TopBar } from "#/features/navigation/topBar/TopBar";
import { AddPodcastArc } from "./components/AddPodcastArc";
import { MissingSeriesItems } from "./components/MissingSeriesItems";
import { SeriesDetailsHeader } from "./components/SeriesDetailsHeader";
import { SeriesDetailsOverview } from "./components/SeriesDetailsOverview";
import { SeriesItems } from "./components/SeriesItems";
import { deleteSeries } from "./seriesDetails";

const route = getRouteApi("/_authenticated/_details/series/$seriesId");

export function SeriesDetailsScreen() {
	const seriesDetails = route.useLoaderData();
	const router = useRouter();
	const { t } = useTranslation();
	const deleteConfirmation = useDeleteConfirmation({
		onDelete: async () => {
			await deleteSeries({ data: { seriesId: seriesDetails.id } });
			router.history.back();
		},
		failureMessage: t("seriesDetails.deleteFailed"),
	});

	return (
		<div className="min-h-screen bg-background text-foreground">
			<TopBar shouldShowBackButton />

			<DeleteConfirmationDialog
				isOpen={deleteConfirmation.isDialogOpen}
				title={t("seriesDetails.deleteTitle")}
				description={t("seriesDetails.deleteDescription", {
					name: seriesDetails.name,
				})}
				isDeleting={deleteConfirmation.isDeleting}
				onCancel={deleteConfirmation.cancelDelete}
				onConfirm={deleteConfirmation.confirmDelete}
			/>

			<div className="px-4 md:px-6 py-8 max-w-5xl mx-auto flex flex-col gap-8 md:gap-10">
				<SeriesDetailsHeader
					seriesDetails={seriesDetails}
					onRequestDelete={deleteConfirmation.requestDelete}
					isDeleting={deleteConfirmation.isDeleting}
				/>
				<SeriesDetailsOverview seriesDetails={seriesDetails} />
				<SeriesItems items={seriesDetails.items} />
				<MissingSeriesItems
					seriesId={seriesDetails.id}
					seriesType={seriesDetails.type}
				/>
				<AddPodcastArc
					seriesType={seriesDetails.type}
					seriesName={seriesDetails.name}
					items={seriesDetails.items}
				/>
			</div>
		</div>
	);
}
