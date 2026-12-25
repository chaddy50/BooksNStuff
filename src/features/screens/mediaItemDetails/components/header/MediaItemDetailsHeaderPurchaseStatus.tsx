import { useRouter } from "@tanstack/react-router";
import { Check, ChevronDown, DollarSign } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useToast } from "#/components/hooks/useToast";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu";
import {
	type MediaItemDetails,
	setPurchaseStatus,
} from "#/features/screens/mediaItemDetails/mediaItemDetails";
import { PurchaseStatus } from "#/lib/enums";

const ICON_COLOR_CLASS_BY_STATUS: Record<PurchaseStatus, string> = {
	not_purchased: "text-gray-500",
	want_to_buy: "text-amber-600",
	purchased: "text-green-600",
	free: "text-green-600",
};

interface MediaItemDetailsHeaderPurchaseStatusProps {
	mediaItemDetails: MediaItemDetails;
}

export function MediaItemDetailsHeaderPurchaseStatus({
	mediaItemDetails,
}: MediaItemDetailsHeaderPurchaseStatusProps) {
	const router = useRouter();
	const { t } = useTranslation();
	const { toast } = useToast();

	async function handleSelect(nextStatus: PurchaseStatus) {
		if (nextStatus === mediaItemDetails.purchaseStatus) return;
		try {
			await setPurchaseStatus({
				data: { mediaItemId: mediaItemDetails.id, purchaseStatus: nextStatus },
			});
			router.invalidate();
		} catch {
			toast(t("mediaItemDetails.purchaseStatusUpdateFailed"), {
				variant: "destructive",
			});
		}
	}

	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<button
					type="button"
					className="inline-flex w-fit items-center gap-1.5 h-6.5 px-2 rounded-full border border-border bg-secondary text-xs font-medium text-foreground"
					data-testid="purchase-status-trigger"
				>
					<DollarSign
						className={`size-3.5 ${ICON_COLOR_CLASS_BY_STATUS[mediaItemDetails.purchaseStatus]}`}
					/>
					{t(`purchaseStatus.${mediaItemDetails.purchaseStatus}`)}
					<ChevronDown className="size-3 opacity-70" />
				</button>
			</DropdownMenuTrigger>
			<DropdownMenuContent align="start">
				{Object.values(PurchaseStatus).map((status) => (
					<DropdownMenuItem key={status} onSelect={() => handleSelect(status)}>
						{status === mediaItemDetails.purchaseStatus && (
							<Check className="size-3.5" />
						)}
						{t(`purchaseStatus.${status}`)}
					</DropdownMenuItem>
				))}
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
