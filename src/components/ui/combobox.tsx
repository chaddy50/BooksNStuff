import { ChevronDownIcon, PlusIcon } from "lucide-react";
import { Popover as PopoverPrimitive } from "radix-ui";
import * as React from "react";

import { cn } from "#/lib/utils";

import { Input } from "./input";

interface ComboboxItem {
	id: number;
	name: string;
}

interface SearchableComboboxProps {
	items: ComboboxItem[];
	triggerLabel: string;
	noValueLabel: string;
	createNewLabel: (name: string) => string;
	onSelect: (id: number | null) => void;
	onCreateNew: (name: string) => void;
	className?: string;
}

const itemOptionClasses =
	"flex w-full cursor-default items-center rounded-sm px-2 py-1.5 text-sm outline-none hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground";

interface ComboboxOptionsListProps {
	items: ComboboxItem[];
	noValueLabel: string;
	trimmedQuery: string;
	createNewLabel: (name: string) => string;
	onSelect: (id: number | null) => void;
	onCreateNew: () => void;
}

function ComboboxOptionsList({
	items,
	noValueLabel,
	trimmedQuery,
	createNewLabel,
	onSelect,
	onCreateNew,
}: ComboboxOptionsListProps) {
	return (
		<div
			className="min-h-0 max-h-56 flex-1 overflow-y-auto overscroll-contain touch-pan-y p-1"
			onWheel={(e) => e.stopPropagation()}
			onTouchMove={(e) => e.stopPropagation()}
		>
			<button
				type="button"
				onClick={() => onSelect(null)}
				className={itemOptionClasses}
			>
				{noValueLabel}
			</button>
			{items.map((item) => (
				<button
					key={item.id}
					type="button"
					onClick={() => onSelect(item.id)}
					className={itemOptionClasses}
				>
					{item.name}
				</button>
			))}
			{trimmedQuery && (
				<button
					type="button"
					onClick={onCreateNew}
					className={cn(itemOptionClasses, "text-muted-foreground gap-1.5")}
				>
					<PlusIcon className="size-3.5 shrink-0" />
					{createNewLabel(trimmedQuery)}
				</button>
			)}
		</div>
	);
}

export function SearchableCombobox({
	items,
	triggerLabel,
	noValueLabel,
	createNewLabel,
	onSelect,
	onCreateNew,
	className,
}: SearchableComboboxProps) {
	const [isOpen, setIsOpen] = React.useState(false);
	const [query, setQuery] = React.useState("");
	const inputRef = React.useRef<HTMLInputElement>(null);

	const filteredItems = query
		? items.filter((item) =>
				item.name.toLowerCase().includes(query.toLowerCase()),
			)
		: items;

	const trimmedQuery = query.trim();

	function handleSelect(id: number | null) {
		onSelect(id);
		setIsOpen(false);
		setQuery("");
	}

	function handleCreateNew() {
		if (trimmedQuery) {
			onCreateNew(trimmedQuery);
			setIsOpen(false);
			setQuery("");
		}
	}

	function handleOpenChange(open: boolean) {
		setIsOpen(open);
		if (!open) {
			setQuery("");
		}
	}

	function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
		if (e.key === "Enter" && trimmedQuery && filteredItems.length === 0) {
			handleCreateNew();
		}
	}

	return (
		<PopoverPrimitive.Root open={isOpen} onOpenChange={handleOpenChange}>
			<PopoverPrimitive.Trigger asChild>
				<button
					type="button"
					className={cn(
						"border-input focus-visible:border-ring focus-visible:ring-ring/50 dark:bg-input/30 dark:hover:bg-input/50 flex h-9 w-full items-center justify-between gap-2 rounded-md border bg-transparent px-3 py-2 text-sm whitespace-nowrap shadow-xs transition-[color,box-shadow] outline-none focus-visible:ring-[3px] disabled:cursor-not-allowed disabled:opacity-50",
						className,
					)}
				>
					<span className="truncate">{triggerLabel}</span>
					<ChevronDownIcon className="size-4 shrink-0 opacity-50" />
				</button>
			</PopoverPrimitive.Trigger>
			<PopoverPrimitive.Portal>
				<PopoverPrimitive.Content
					align="start"
					sideOffset={4}
					onOpenAutoFocus={(e) => {
						e.preventDefault();
						inputRef.current?.focus();
					}}
					className="bg-popover text-popover-foreground data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 z-50 flex max-h-(--radix-popper-available-height) w-(--radix-popover-trigger-width) flex-col overflow-hidden rounded-md border shadow-md"
				>
					<div className="shrink-0 border-b border-border p-1">
						<Input
							ref={inputRef}
							value={query}
							onChange={(e) => setQuery(e.target.value)}
							onKeyDown={handleKeyDown}
							placeholder="Search..."
							className="h-8 border-0 shadow-none focus-visible:ring-0"
						/>
					</div>
					<ComboboxOptionsList
						items={filteredItems}
						noValueLabel={noValueLabel}
						trimmedQuery={trimmedQuery}
						createNewLabel={createNewLabel}
						onSelect={handleSelect}
						onCreateNew={handleCreateNew}
					/>
				</PopoverPrimitive.Content>
			</PopoverPrimitive.Portal>
		</PopoverPrimitive.Root>
	);
}
