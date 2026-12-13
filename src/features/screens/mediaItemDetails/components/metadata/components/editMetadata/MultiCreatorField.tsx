import { CheckIcon, ChevronDownIcon, PlusIcon } from "lucide-react";
import { Popover as PopoverPrimitive } from "radix-ui";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { Input } from "#/components/ui/input";
import { getCreatorListForUser } from "#/features/screens/creatorDetails/creatorDetails";
import { cn } from "#/lib/utils";

import { FormField } from "./FormField";

export type MultiCreatorFieldValue = Array<
	| { mode: "existing"; creatorId: number; name: string }
	| { mode: "new"; name: string }
>;

interface MultiCreatorFieldProps {
	label: string;
	initialValue: MultiCreatorFieldValue;
	onChange: (value: MultiCreatorFieldValue) => void;
}

const itemOptionClasses =
	"flex w-full cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-none hover:bg-accent hover:text-accent-foreground focus:bg-accent focus:text-accent-foreground";

function isSameEntry(
	a: MultiCreatorFieldValue[number],
	b: MultiCreatorFieldValue[number],
): boolean {
	if (a.mode === "existing" && b.mode === "existing") {
		return a.creatorId === b.creatorId;
	}
	if (a.mode === "new" && b.mode === "new") {
		return a.name === b.name;
	}
	return false;
}

function entryName(entry: MultiCreatorFieldValue[number]): string {
	return entry.name;
}

interface OptionRowProps {
	optionKey: string;
	name: string;
	isSelected: boolean;
	onToggle: () => void;
}

function OptionRow({ optionKey, name, isSelected, onToggle }: OptionRowProps) {
	return (
		<button
			key={optionKey}
			type="button"
			role="option"
			aria-selected={isSelected}
			onClick={onToggle}
			className={cn(
				itemOptionClasses,
				isSelected && "bg-accent text-accent-foreground",
			)}
		>
			<span className="size-4 shrink-0 flex items-center justify-center">
				{isSelected && <CheckIcon className="size-4" />}
			</span>
			{name}
		</button>
	);
}

export function MultiCreatorField({
	label,
	initialValue,
	onChange,
}: MultiCreatorFieldProps) {
	const { t } = useTranslation();
	const [value, setValue] = useState<MultiCreatorFieldValue>(initialValue);
	const [creatorList, setCreatorList] = useState<
		{ id: number; name: string }[]
	>([]);
	const [isOpen, setIsOpen] = useState(false);
	const [query, setQuery] = useState("");
	const inputRef = useRef<HTMLInputElement>(null);

	useEffect(() => {
		getCreatorListForUser().then(setCreatorList);
	}, []);

	function notify(next: MultiCreatorFieldValue) {
		setValue(next);
		onChange(next);
	}

	function toggle(entry: MultiCreatorFieldValue[number]) {
		const isSelected = value.some((existing) => isSameEntry(existing, entry));
		notify(
			isSelected
				? value.filter((existing) => !isSameEntry(existing, entry))
				: [...value, entry],
		);
	}

	function addNew(name: string) {
		notify([...value, { mode: "new", name }]);
		setQuery("");
	}

	function handleOpenChange(open: boolean) {
		setIsOpen(open);
		if (!open) setQuery("");
	}

	const trimmedQuery = query.trim();
	const pendingNewEntries = value.filter((entry) => entry.mode === "new");
	const existingCreatorOptions = creatorList.filter((creator) =>
		trimmedQuery
			? creator.name.toLowerCase().includes(trimmedQuery.toLowerCase())
			: true,
	);
	const hasExactMatch = creatorList.some(
		(creator) => creator.name.toLowerCase() === trimmedQuery.toLowerCase(),
	);

	const triggerLabel =
		value.length > 0 ? value.map(entryName).join(", ") : label;

	return (
		<FormField label={label}>
			<PopoverPrimitive.Root open={isOpen} onOpenChange={handleOpenChange}>
				<PopoverPrimitive.Trigger asChild>
					<button
						type="button"
						className={cn(
							"border-input focus-visible:border-ring focus-visible:ring-ring/50 dark:bg-input/30 dark:hover:bg-input/50 flex h-9 w-full items-center justify-between gap-2 rounded-md border bg-transparent px-3 py-2 text-sm whitespace-nowrap shadow-xs transition-[color,box-shadow] outline-none focus-visible:ring-[3px]",
							value.length > 0 && "border-primary",
						)}
					>
						<span
							className={cn(
								"truncate",
								value.length === 0 && "text-muted-foreground",
							)}
						>
							{triggerLabel}
						</span>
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
						className="bg-popover text-popover-foreground z-50 flex max-h-(--radix-popper-available-height) w-(--radix-popover-trigger-width) flex-col overflow-hidden rounded-md border shadow-md"
					>
						<div className="shrink-0 border-b border-border p-1">
							<Input
								ref={inputRef}
								value={query}
								onChange={(e) => setQuery(e.target.value)}
								placeholder="Search..."
								className="h-8 border-0 shadow-none focus-visible:ring-0"
							/>
						</div>
						<div
							role="listbox"
							className="min-h-0 max-h-56 flex-1 overflow-y-auto p-1"
						>
							{pendingNewEntries.map((entry) => (
								<OptionRow
									key={`new-${entry.name}`}
									optionKey={`new-${entry.name}`}
									name={entry.name}
									isSelected
									onToggle={() => toggle(entry)}
								/>
							))}
							{existingCreatorOptions.map((creator) => (
								<OptionRow
									key={creator.id}
									optionKey={String(creator.id)}
									name={creator.name}
									isSelected={value.some(
										(entry) =>
											entry.mode === "existing" &&
											entry.creatorId === creator.id,
									)}
									onToggle={() =>
										toggle({
											mode: "existing",
											creatorId: creator.id,
											name: creator.name,
										})
									}
								/>
							))}
							{trimmedQuery && !hasExactMatch && (
								<button
									type="button"
									onClick={() => addNew(trimmedQuery)}
									className={cn(
										itemOptionClasses,
										"text-muted-foreground gap-1.5",
									)}
								>
									<PlusIcon className="size-3.5 shrink-0" />
									{t("metadata.createNewCreator")} "{trimmedQuery}"
								</button>
							)}
						</div>
					</PopoverPrimitive.Content>
				</PopoverPrimitive.Portal>
			</PopoverPrimitive.Root>
		</FormField>
	);
}
