import { useRouter } from "@tanstack/react-router";
import { Pencil } from "lucide-react";
import { useId, useState } from "react";
import { useTranslation } from "react-i18next";

import { DeleteButton } from "#/components/DeleteButton";
import { useIsMobile } from "#/components/hooks/useIsMobile";
import { useToast } from "#/components/hooks/useToast";
import { Button } from "#/components/ui/button";
import { Input } from "#/components/ui/input";
import { Label } from "#/components/ui/label";
import {
	RESPONSIVE_DIALOG_MOBILE_DESTRUCTIVE_CLASSNAME,
	ResponsiveDialog,
	ResponsiveDialogBody,
	ResponsiveDialogDescription,
	ResponsiveDialogFooter,
	ResponsiveDialogHeader,
	ResponsiveDialogTitle,
} from "#/components/ui/responsive-dialog";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "#/components/ui/select";
import { Switch } from "#/components/ui/switch";
import { Textarea } from "#/components/ui/textarea";
import { FormField } from "#/features/screens/mediaItemDetails/components/metadata/components/editMetadata/FormField";
import {
	type SeriesDetails,
	updateSeriesMetadata,
	updateSeriesStatus,
} from "#/features/screens/seriesDetails/seriesDetails";
import { MediaItemStatus } from "#/lib/enums";

interface EditSeriesDialogProps {
	seriesDetails: SeriesDetails;
	onRequestDelete: () => void;
	isDeleting: boolean;
}

export function EditSeriesDialog({
	seriesDetails,
	onRequestDelete,
	isDeleting,
}: EditSeriesDialogProps) {
	const { t } = useTranslation();
	const router = useRouter();
	const { toast } = useToast();
	const isMobile = useIsMobile();

	const [isOpen, setIsOpen] = useState(false);
	const [isSaving, setIsSaving] = useState(false);

	const [name, setName] = useState(seriesDetails.name);
	const [description, setDescription] = useState(
		seriesDetails.description ?? "",
	);
	const [isOngoing, setIsOngoing] = useState(seriesDetails.isOngoing);

	const isOngoingToggleId = useId();

	async function handleStatusChange(status: string) {
		try {
			await updateSeriesStatus({
				data: { seriesId: seriesDetails.id, status: status as MediaItemStatus },
			});
			router.invalidate();
		} catch {
			toast(t("seriesDetails.statusUpdateFailed"), { variant: "destructive" });
		}
	}

	async function handleSave() {
		setIsSaving(true);
		try {
			await updateSeriesMetadata({
				data: {
					seriesId: seriesDetails.id,
					name,
					description: description || undefined,
					isOngoing,
				},
			});
			router.invalidate();
			setIsOpen(false);
		} catch (err) {
			toast(err instanceof Error ? err.message : "Failed to save changes.", {
				variant: "destructive",
			});
		} finally {
			setIsSaving(false);
		}
	}

	return (
		<>
			<Button
				variant="ghost"
				size="icon-sm"
				className="text-muted-foreground hover:text-foreground"
				onClick={() => setIsOpen(true)}
				aria-label={t("seriesDetails.edit")}
			>
				<Pencil className="size-4" />
			</Button>

			<ResponsiveDialog
				open={isOpen}
				onOpenChange={(open) => !open && setIsOpen(false)}
				className="sm:max-w-lg"
			>
				<ResponsiveDialogHeader
					close={{
						label: t("common.cancel"),
						onClick: () => setIsOpen(false),
						disabled: isSaving,
					}}
					save={{
						label: t("common.save"),
						onClick: handleSave,
						disabled: isSaving,
					}}
				>
					<ResponsiveDialogTitle>
						{t("seriesDetails.edit")}
					</ResponsiveDialogTitle>
				</ResponsiveDialogHeader>

				<ResponsiveDialogBody className="flex flex-col gap-4 md:max-h-[65vh] md:overflow-y-auto md:pr-1">
					<ResponsiveDialogDescription className="sr-only">
						{t("seriesDetails.editDescription")}
					</ResponsiveDialogDescription>

					<FormField label={t("metadata.title")}>
						<Input value={name} onChange={(e) => setName(e.target.value)} />
					</FormField>

					<FormField label={t("metadata.description")}>
						<Textarea
							value={description}
							onChange={(e) => setDescription(e.target.value)}
							rows={3}
						/>
					</FormField>

					<FormField label={t("series.columns.status")}>
						<Select
							value={seriesDetails.status}
							onValueChange={handleStatusChange}
						>
							<SelectTrigger>
								<SelectValue />
							</SelectTrigger>
							<SelectContent>
								{Object.values(MediaItemStatus).map((status) => (
									<SelectItem key={status} value={status}>
										{t(`status.${status}`)}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					</FormField>

					<div className="flex items-center gap-3">
						<Switch
							id={isOngoingToggleId}
							checked={isOngoing}
							onCheckedChange={setIsOngoing}
						/>
						<Label htmlFor={isOngoingToggleId}>
							{t("seriesDetails.ongoing")}
						</Label>
					</div>

					{isMobile && (
						<DeleteButton
							onClick={onRequestDelete}
							disabled={isDeleting}
							className={RESPONSIVE_DIALOG_MOBILE_DESTRUCTIVE_CLASSNAME}
						>
							{t("seriesDetails.delete")}
						</DeleteButton>
					)}
				</ResponsiveDialogBody>

				<ResponsiveDialogFooter>
					<DeleteButton onClick={onRequestDelete} disabled={isDeleting}>
						{t("seriesDetails.delete")}
					</DeleteButton>
					<Button
						variant="outline"
						onClick={() => setIsOpen(false)}
						disabled={isSaving}
					>
						{t("common.cancel")}
					</Button>
					<Button onClick={handleSave} disabled={isSaving}>
						{t("common.save")}
					</Button>
				</ResponsiveDialogFooter>
			</ResponsiveDialog>
		</>
	);
}
