import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "#/components/ui/button";
import {
	ResponsiveDialog,
	ResponsiveDialogBody,
	ResponsiveDialogDescription,
	ResponsiveDialogFooter,
	ResponsiveDialogHeader,
	ResponsiveDialogTitle,
} from "#/components/ui/responsive-dialog";
import { Textarea } from "#/components/ui/textarea";
import { FormField } from "#/features/screens/mediaItemDetails/components/metadata/components/editMetadata/FormField";

interface DropMediaItemDialogProps {
	open: boolean;
	onClose: () => void;
	onConfirm: (reason: string) => void;
	isSubmitting: boolean;
}

export function DropMediaItemDialog({
	open,
	onClose,
	onConfirm,
	isSubmitting,
}: DropMediaItemDialogProps) {
	const { t } = useTranslation();
	const [reason, setReason] = useState("");

	function handleClose() {
		setReason("");
		onClose();
	}

	function handleConfirm() {
		onConfirm(reason);
		setReason("");
	}

	return (
		<ResponsiveDialog
			open={open}
			onOpenChange={(isOpen) => !isOpen && handleClose()}
			className="sm:max-w-md"
		>
			<ResponsiveDialogHeader
				close={{
					label: t("common.cancel"),
					onClick: handleClose,
					disabled: isSubmitting,
				}}
				save={{
					label: t("mediaItemDetails.markAsDropped"),
					onClick: handleConfirm,
					disabled: isSubmitting,
				}}
			>
				<ResponsiveDialogTitle>
					{t("mediaItemDetails.dropDialogTitle")}
				</ResponsiveDialogTitle>
			</ResponsiveDialogHeader>

			<ResponsiveDialogBody>
				<ResponsiveDialogDescription>
					{t("mediaItemDetails.dropDialogDescription")}
				</ResponsiveDialogDescription>

				<FormField label={t("mediaItemDetails.dropReasonLabel")}>
					<Textarea
						value={reason}
						onChange={(e) => setReason(e.target.value)}
						rows={3}
					/>
				</FormField>
			</ResponsiveDialogBody>

			<ResponsiveDialogFooter>
				<Button variant="outline" onClick={handleClose} disabled={isSubmitting}>
					{t("common.cancel")}
				</Button>
				<Button onClick={handleConfirm} disabled={isSubmitting}>
					{t("mediaItemDetails.markAsDropped")}
				</Button>
			</ResponsiveDialogFooter>
		</ResponsiveDialog>
	);
}
