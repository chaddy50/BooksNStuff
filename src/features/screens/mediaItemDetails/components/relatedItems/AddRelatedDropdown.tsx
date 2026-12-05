import { ChevronDown } from "lucide-react";
import { useTranslation } from "react-i18next";

import { Button } from "#/components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "#/components/ui/dropdown-menu";

interface AddRelatedDropdownProps {
	onSelectItem: () => void;
	onSelectLink: () => void;
}

export function AddRelatedDropdown({
	onSelectItem,
	onSelectLink,
}: AddRelatedDropdownProps) {
	const { t } = useTranslation();

	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<Button variant="outline" size="sm">
					{t("relatedItems.addButton")}
					<ChevronDown className="size-3.5" />
				</Button>
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end">
				<DropdownMenuItem onSelect={onSelectItem}>
					{t("relatedItems.addItemOption")}
				</DropdownMenuItem>
				<DropdownMenuItem onSelect={onSelectLink}>
					{t("relatedItems.addLinkOption")}
				</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
