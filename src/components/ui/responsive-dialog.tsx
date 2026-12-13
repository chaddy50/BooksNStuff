import { XIcon } from "lucide-react";
import type { Dialog as DialogPrimitive } from "radix-ui";
import type * as React from "react";
import { useIsMobile } from "#/components/hooks/useIsMobile";
import { Button } from "#/components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "#/components/ui/dialog";
import {
	Sheet,
	SheetContent,
	SheetHeader,
	SheetTitle,
} from "#/components/ui/sheet";
import { cn } from "#/lib/utils";

interface ResponsiveDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	children: React.ReactNode;
	className?: string;
	showCloseButton?: boolean;
	onKeyDown?: React.KeyboardEventHandler<HTMLDivElement>;
	onEscapeKeyDown?: React.ComponentProps<
		typeof DialogPrimitive.Content
	>["onEscapeKeyDown"];
	onInteractOutside?: React.ComponentProps<
		typeof DialogPrimitive.Content
	>["onInteractOutside"];
}

function ResponsiveDialog({
	open,
	onOpenChange,
	children,
	className,
	showCloseButton = true,
	onKeyDown,
	onEscapeKeyDown,
	onInteractOutside,
}: ResponsiveDialogProps) {
	const isMobile = useIsMobile();

	if (isMobile) {
		return (
			<Sheet open={open} onOpenChange={onOpenChange}>
				<SheetContent
					className={className}
					showCloseButton={false}
					variant="fullscreen"
					onKeyDown={onKeyDown}
					onEscapeKeyDown={onEscapeKeyDown}
					onInteractOutside={onInteractOutside}
				>
					{children}
				</SheetContent>
			</Sheet>
		);
	}

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent
				className={className}
				showCloseButton={showCloseButton}
				onKeyDown={onKeyDown}
				onEscapeKeyDown={onEscapeKeyDown}
				onInteractOutside={onInteractOutside}
			>
				{children}
			</DialogContent>
		</Dialog>
	);
}

interface ResponsiveDialogHeaderAction {
	label: string;
	onClick: () => void;
	disabled?: boolean;
}

interface ResponsiveDialogHeaderProps extends React.ComponentProps<"div"> {
	close?: ResponsiveDialogHeaderAction;
	save?: ResponsiveDialogHeaderAction;
}

function ResponsiveDialogHeaderCloseButton({
	action,
}: {
	action?: ResponsiveDialogHeaderAction;
}) {
	if (!action) return <div className="size-9" />;
	return (
		<Button
			variant="ghost"
			size="icon-sm"
			onClick={action.onClick}
			disabled={action.disabled}
			aria-label={action.label}
			className="text-muted-foreground"
		>
			<XIcon />
		</Button>
	);
}

function ResponsiveDialogHeaderSaveButton({
	action,
}: {
	action?: ResponsiveDialogHeaderAction;
}) {
	if (!action) return <div className="size-9" />;
	return (
		<Button size="sm" onClick={action.onClick} disabled={action.disabled}>
			{action.label}
		</Button>
	);
}

function ResponsiveDialogMobileAppBar({
	children,
	close,
	save,
}: {
	children: React.ReactNode;
	close?: ResponsiveDialogHeaderAction;
	save?: ResponsiveDialogHeaderAction;
}) {
	return (
		<div
			data-slot="sheet-header"
			className="flex items-center justify-between gap-2 border-b border-border px-2 py-2"
		>
			<ResponsiveDialogHeaderCloseButton action={close} />
			<div className="flex-1 truncate text-center">{children}</div>
			<ResponsiveDialogHeaderSaveButton action={save} />
		</div>
	);
}

function ResponsiveDialogHeader({
	className,
	children,
	close,
	save,
	...props
}: ResponsiveDialogHeaderProps) {
	const isMobile = useIsMobile();

	if (isMobile && (close || save)) {
		return (
			<ResponsiveDialogMobileAppBar close={close} save={save}>
				{children}
			</ResponsiveDialogMobileAppBar>
		);
	}

	const Header = isMobile ? SheetHeader : DialogHeader;
	return (
		<Header className={className} {...props}>
			{children}
		</Header>
	);
}

function ResponsiveDialogTitle({
	className,
	...props
}: React.ComponentProps<"h2">) {
	const isMobile = useIsMobile();
	const Title = isMobile ? SheetTitle : DialogTitle;
	return <Title className={className} {...props} />;
}

function ResponsiveDialogDescription({
	className,
	...props
}: React.ComponentProps<"p">) {
	return <DialogDescription className={className} {...props} />;
}

/** Wraps a modal's main content. Dialog already pads itself uniformly, but Sheet only pads its header — this supplies the matching inset for everything in between. */
function ResponsiveDialogBody({
	className,
	...props
}: React.ComponentProps<"div">) {
	const isMobile = useIsMobile();
	return (
		<div
			data-slot="responsive-dialog-body"
			className={cn(
				isMobile && "flex-1 min-h-0 px-6 py-4 overflow-y-auto",
				className,
			)}
			{...props}
		/>
	);
}

function ResponsiveDialogFooter({
	className,
	...props
}: React.ComponentProps<"div">) {
	const isMobile = useIsMobile();
	if (isMobile) return null;
	return (
		<div
			data-slot="responsive-dialog-footer"
			className={cn(
				"flex flex-col-reverse gap-2 sm:flex-row sm:justify-end",
				className,
			)}
			{...props}
		/>
	);
}

/** Destructive action placement for mobile, where Save/Cancel moved into the header and the footer no longer renders. */
function ResponsiveDialogMobileDestructiveRow({
	className,
	...props
}: React.ComponentProps<"div">) {
	const isMobile = useIsMobile();
	if (!isMobile) return null;
	return (
		<div
			className={cn("mt-2 border-t border-border pt-4", className)}
			{...props}
		/>
	);
}

export {
	ResponsiveDialog,
	ResponsiveDialogHeader,
	ResponsiveDialogTitle,
	ResponsiveDialogDescription,
	ResponsiveDialogBody,
	ResponsiveDialogFooter,
	ResponsiveDialogMobileDestructiveRow,
};
