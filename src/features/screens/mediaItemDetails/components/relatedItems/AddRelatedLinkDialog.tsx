import { useRouter } from "@tanstack/react-router";
import { type FormEvent, useState } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "#/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "#/components/ui/dialog";
import { Input } from "#/components/ui/input";
import { addResourceLink } from "#/features/screens/mediaItemDetails/resourceLinks";

interface AddRelatedLinkDialogProps {
	mediaItemId: number;
	isOpen: boolean;
	onOpenChange: (open: boolean) => void;
}

function isParsableUrl(value: string): boolean {
	try {
		new URL(value);
		return true;
	} catch {
		return false;
	}
}

export function AddRelatedLinkDialog({
	mediaItemId,
	isOpen,
	onOpenChange,
}: AddRelatedLinkDialogProps) {
	const { t } = useTranslation();
	const router = useRouter();
	const [url, setUrl] = useState("");
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [errorMessage, setErrorMessage] = useState<string | null>(null);

	async function handleSubmit(event: FormEvent) {
		event.preventDefault();

		if (!isParsableUrl(url)) {
			setErrorMessage(t("relatedItems.linkInvalidUrl"));
			return;
		}

		setErrorMessage(null);
		setIsSubmitting(true);
		try {
			await addResourceLink({ data: { mediaItemId, url } });
			router.invalidate();
			setUrl("");
		} catch {
			setErrorMessage(t("relatedItems.linkAddFailed"));
		} finally {
			setIsSubmitting(false);
		}
	}

	return (
		<Dialog open={isOpen} onOpenChange={onOpenChange}>
			<DialogContent>
				<DialogHeader>
					<DialogTitle>{t("relatedItems.linkDialogTitle")}</DialogTitle>
					<DialogDescription className="sr-only">
						{t("relatedItems.linkDialogDescription")}
					</DialogDescription>
				</DialogHeader>

				<form
					onSubmit={handleSubmit}
					noValidate
					className="flex flex-col gap-2"
				>
					<Input
						value={url}
						onChange={(event) => setUrl(event.target.value)}
						placeholder={t("relatedItems.linkUrlPlaceholder")}
						type="url"
						disabled={isSubmitting}
					/>
					{errorMessage && (
						<p className="text-sm text-destructive">{errorMessage}</p>
					)}
					<Button type="submit" disabled={isSubmitting} className="self-end">
						{t("relatedItems.linkAddButton")}
					</Button>
				</form>
			</DialogContent>
		</Dialog>
	);
}
