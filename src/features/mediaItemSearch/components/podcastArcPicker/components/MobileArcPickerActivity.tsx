import { XIcon } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "#/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogTitle,
} from "#/components/ui/dialog";

interface MobileArcPickerActivityProps {
	isOpen: boolean;
	onOpenChange: (open: boolean) => void;
	title: string;
	description: string;
	onClose: () => void;
	primaryActionLabel: string;
	onPrimaryAction: () => void;
	isPrimaryActionDisabled: boolean;
	isPending: boolean;
	children: ReactNode;
}

export function MobileArcPickerActivity({
	isOpen,
	onOpenChange,
	title,
	description,
	onClose,
	primaryActionLabel,
	onPrimaryAction,
	isPrimaryActionDisabled,
	isPending,
	children,
}: MobileArcPickerActivityProps) {
	return (
		<Dialog open={isOpen} onOpenChange={onOpenChange}>
			<DialogContent
				showCloseButton={false}
				className="fixed inset-0 top-0 left-0 h-full w-full max-w-none translate-x-0 translate-y-0 rounded-none border-0 p-0 gap-0 flex flex-col"
			>
				<DialogTitle className="sr-only">{title}</DialogTitle>
				<DialogDescription className="sr-only">{description}</DialogDescription>

				<div className="flex items-center justify-between gap-2 border-b px-2 py-2">
					<Button
						variant="ghost"
						size="icon-sm"
						onClick={onClose}
						aria-label="Close"
						className="text-muted-foreground"
					>
						<XIcon />
					</Button>
					<div className="flex-1 truncate text-center text-sm font-semibold">
						{title}
					</div>
					<Button
						size="sm"
						onClick={onPrimaryAction}
						disabled={isPrimaryActionDisabled || isPending}
					>
						{primaryActionLabel}
					</Button>
				</div>

				<div className="flex-1 min-h-0 p-4 flex flex-col gap-4 min-w-0">
					{children}
				</div>
			</DialogContent>
		</Dialog>
	);
}
