import { CheckIcon, ChevronDownIcon, PlusIcon } from "lucide-react";
import { Popover as PopoverPrimitive } from "radix-ui";
import { forwardRef, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { Input } from "#/components/ui/input";
import { getCreatorListForUser } from "#/features/screens/creatorDetails/creatorDetails";
import { cn, withSelectedFirst } from "#/lib/utils";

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

function isExistingCreatorSelected(
	creatorId: number,
	selectedValue: MultiCreatorFieldValue,
): boolean {
	return selectedValue.some(
		(entry) => entry.mode === "existing" && entry.creatorId === creatorId,
	);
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

interface CreatorFieldTriggerProps
	extends React.ButtonHTMLAttributes<HTMLButtonElement> {
	triggerLabel: string;
	hasSelection: boolean;
}

const CreatorFieldTrigger = forwardRef<
	HTMLButtonElement,
	CreatorFieldTriggerProps
>(function CreatorFieldTrigger(
	{ triggerLabel, hasSelection, className, ...buttonProps },
	ref,
) {
	return (
		<button
			ref={ref}
			type="button"
			className={cn(
				"border-input focus-visible:border-ring focus-visible:ring-ring/50 dark:bg-input/30 dark:hover:bg-input/50 flex h-9 w-full items-center justify-between gap-2 rounded-md border bg-transparent px-3 py-2 text-sm whitespace-nowrap shadow-xs transition-[color,box-shadow] outline-none focus-visible:ring-[3px]",
				hasSelection && "border-primary",
				className,
			)}
			{...buttonProps}
		>
			<span
				className={cn("truncate", !hasSelection && "text-muted-foreground")}
			>
				{triggerLabel}
			</span>
			<ChevronDownIcon className="size-4 shrink-0 opacity-50" />
		</button>
	);
});

interface CreatorSearchInputProps {
	inputRef: React.RefObject<HTMLInputElement | null>;
	query: string;
	onQueryChange: (query: string) => void;
}

function CreatorSearchInput({
	inputRef,
	query,
	onQueryChange,
}: CreatorSearchInputProps) {
	return (
		<div className="shrink-0 border-b border-border p-1">
			<Input
				ref={inputRef}
				value={query}
				onChange={(e) => onQueryChange(e.target.value)}
				placeholder="Search..."
				className="h-8 border-0 shadow-none focus-visible:ring-0"
			/>
		</div>
	);
}

interface CreatorOptionsListProps {
	pendingNewEntries: MultiCreatorFieldValue;
	existingCreatorOptions: Array<{ id: number; name: string }>;
	selectedValue: MultiCreatorFieldValue;
	trimmedQuery: string;
	hasExactMatch: boolean;
	onToggle: (entry: MultiCreatorFieldValue[number]) => void;
	onAddNew: (name: string) => void;
}

function CreatorOptionsList({
	pendingNewEntries,
	existingCreatorOptions,
	selectedValue,
	trimmedQuery,
	hasExactMatch,
	onToggle,
	onAddNew,
}: CreatorOptionsListProps) {
	const { t } = useTranslation();

	return (
		<div role="listbox" className="min-h-0 max-h-56 flex-1 overflow-y-auto p-1">
			{pendingNewEntries.map((entry) => (
				<OptionRow
					key={`new-${entry.name}`}
					optionKey={`new-${entry.name}`}
					name={entry.name}
					isSelected
					onToggle={() => onToggle(entry)}
				/>
			))}
			{existingCreatorOptions.map((creator) => (
				<OptionRow
					key={creator.id}
					optionKey={String(creator.id)}
					name={creator.name}
					isSelected={isExistingCreatorSelected(creator.id, selectedValue)}
					onToggle={() =>
						onToggle({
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
					onClick={() => onAddNew(trimmedQuery)}
					className={cn(itemOptionClasses, "text-muted-foreground gap-1.5")}
				>
					<PlusIcon className="size-3.5 shrink-0" />
					{t("metadata.createNewCreator")} &quot;{trimmedQuery}&quot;
				</button>
			)}
		</div>
	);
}

export function MultiCreatorField({
	label,
	initialValue,
	onChange,
}: MultiCreatorFieldProps) {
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
	const matchingCreators = creatorList.filter((creator) =>
		trimmedQuery
			? creator.name.toLowerCase().includes(trimmedQuery.toLowerCase())
			: true,
	);
	const existingCreatorOptions = withSelectedFirst(
		matchingCreators,
		(creator) => isExistingCreatorSelected(creator.id, value),
	);
	const hasExactMatch = creatorList.some(
		(creator) => creator.name.toLowerCase() === trimmedQuery.toLowerCase(),
	);

	const triggerLabel =
		value.length > 0 ? value.map(entryName).join(", ") : label;

	return (
		<FormField label={label}>
			<CreatorDropdown
				isOpen={isOpen}
				onOpenChange={handleOpenChange}
				triggerLabel={triggerLabel}
				hasSelection={value.length > 0}
				query={query}
				onQueryChange={setQuery}
				inputRef={inputRef}
				pendingNewEntries={pendingNewEntries}
				existingCreatorOptions={existingCreatorOptions}
				selectedValue={value}
				trimmedQuery={trimmedQuery}
				hasExactMatch={hasExactMatch}
				onToggle={toggle}
				onAddNew={addNew}
			/>
		</FormField>
	);
}

interface CreatorDropdownProps extends CreatorOptionsListProps {
	isOpen: boolean;
	onOpenChange: (open: boolean) => void;
	triggerLabel: string;
	hasSelection: boolean;
	query: string;
	onQueryChange: (query: string) => void;
	inputRef: React.RefObject<HTMLInputElement | null>;
}

function CreatorDropdown({
	isOpen,
	onOpenChange,
	triggerLabel,
	hasSelection,
	query,
	onQueryChange,
	inputRef,
	...optionsListProps
}: CreatorDropdownProps) {
	return (
		<PopoverPrimitive.Root open={isOpen} onOpenChange={onOpenChange}>
			<PopoverPrimitive.Trigger asChild>
				<CreatorFieldTrigger
					triggerLabel={triggerLabel}
					hasSelection={hasSelection}
				/>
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
					<CreatorSearchInput
						inputRef={inputRef}
						query={query}
						onQueryChange={onQueryChange}
					/>
					<CreatorOptionsList {...optionsListProps} />
				</PopoverPrimitive.Content>
			</PopoverPrimitive.Portal>
		</PopoverPrimitive.Root>
	);
}
