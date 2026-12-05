import { useRouter } from "@tanstack/react-router";
import { ChevronDown, X } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { MediaItemCard } from "#/components/MediaItemCard";
import { SectionLabel } from "#/components/SectionLabel";
import { Button } from "#/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu";
import type { MediaItemDetails } from "#/features/screens/mediaItemDetails/mediaItemDetails";
import { removeRelatedMediaItem } from "#/features/screens/mediaItemDetails/relatedItems";
import { removeResourceLink } from "#/features/screens/mediaItemDetails/resourceLinks";
import { AddRelatedItemDialog } from "./AddRelatedItemDialog";
import { AddRelatedLinkDialog } from "./AddRelatedLinkDialog";
import { ResourceLinkCard } from "./ResourceLinkCard";

interface RelatedItemsProps {
	mediaItemDetails: MediaItemDetails;
}

export function RelatedItems({ mediaItemDetails }: RelatedItemsProps) {
	const { t } = useTranslation();
	const router = useRouter();
	const [isItemDialogOpen, setIsItemDialogOpen] = useState(false);
	const [isLinkDialogOpen, setIsLinkDialogOpen] = useState(false);
	const [removingId, setRemovingId] = useState<number | null>(null);
	const [removingLinkId, setRemovingLinkId] = useState<number | null>(null);

	async function handleRemove(relatedMediaItemId: number) {
		setRemovingId(relatedMediaItemId);
		try {
			await removeRelatedMediaItem({
				data: { mediaItemId: mediaItemDetails.id, relatedMediaItemId },
			});
			router.invalidate();
		} finally {
			setRemovingId(null);
		}
	}

	async function handleRemoveLink(resourceLinkId: number) {
		setRemovingLinkId(resourceLinkId);
		try {
			await removeResourceLink({
				data: { mediaItemId: mediaItemDetails.id, resourceLinkId },
			});
			router.invalidate();
		} finally {
			setRemovingLinkId(null);
		}
	}

	return (
		<div>
			<div className="flex items-center justify-between mb-3">
				<SectionLabel>{t("relatedItems.title")}</SectionLabel>
				<DropdownMenu>
					<DropdownMenuTrigger asChild>
						<Button variant="outline" size="sm">
							{t("relatedItems.addButton")}
							<ChevronDown className="size-3.5" />
						</Button>
					</DropdownMenuTrigger>
					<DropdownMenuContent align="end">
						<DropdownMenuItem onSelect={() => setIsItemDialogOpen(true)}>
							{t("relatedItems.addItemOption")}
						</DropdownMenuItem>
						<DropdownMenuItem onSelect={() => setIsLinkDialogOpen(true)}>
							{t("relatedItems.addLinkOption")}
						</DropdownMenuItem>
					</DropdownMenuContent>
				</DropdownMenu>
			</div>

			{mediaItemDetails.relatedItems.length === 0 ? (
				<p className="text-sm text-muted-foreground">
					{t("relatedItems.empty")}
				</p>
			) : (
				<div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
					{mediaItemDetails.relatedItems.map((item) => (
						<div key={item.id} className="group relative">
							<MediaItemCard mediaItem={item} />
							<Button
								variant="ghost"
								size="icon-xs"
								className="absolute top-1.5 left-1.5 bg-black/60 text-white backdrop-blur-sm hover:bg-black/80 hover:text-white opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100"
								onClick={() => handleRemove(item.id)}
								disabled={removingId === item.id}
								aria-label={t("relatedItems.remove", { title: item.title })}
							>
								<X className="size-3" />
							</Button>
						</div>
					))}
				</div>
			)}

			{mediaItemDetails.resourceLinks.length > 0 && (
				<div className="mt-4 pt-4 border-t border-border grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
					{mediaItemDetails.resourceLinks.map((link) => (
						<ResourceLinkCard
							key={link.id}
							resourceLink={link}
							onRemove={() => handleRemoveLink(link.id)}
							isRemoving={removingLinkId === link.id}
						/>
					))}
				</div>
			)}

			<AddRelatedItemDialog
				mediaItemId={mediaItemDetails.id}
				isOpen={isItemDialogOpen}
				onOpenChange={setIsItemDialogOpen}
			/>
			<AddRelatedLinkDialog
				mediaItemId={mediaItemDetails.id}
				isOpen={isLinkDialogOpen}
				onOpenChange={setIsLinkDialogOpen}
			/>
		</div>
	);
}
