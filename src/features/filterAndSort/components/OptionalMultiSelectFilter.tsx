import { Label } from "#/components/ui/label";
import { MultiSelectFilter } from "#/components/ui/multi-select-filter";

interface OptionalMultiSelectFilterProps {
	label: string;
	availableOptions: string[];
	selectedValues: string[];
	onToggle: (value: string) => void;
	blankOption?: { value: string; label: string };
}

/**
 * Renders nothing once `availableOptions` is empty — keeps each call site in
 * `Filters` from needing its own "is there anything to filter by" branch.
 */
export function OptionalMultiSelectFilter({
	label,
	availableOptions,
	selectedValues,
	onToggle,
	blankOption,
}: OptionalMultiSelectFilterProps) {
	if (availableOptions.length === 0) {
		return null;
	}

	const realOptions = availableOptions.map((value) => ({
		value,
		label: value,
	}));
	const options = blankOption ? [blankOption, ...realOptions] : realOptions;

	return (
		<div className="flex flex-col gap-1.5">
			<Label>{label}</Label>
			<MultiSelectFilter
				label={label}
				options={options}
				selectedValues={selectedValues}
				onToggle={onToggle}
			/>
		</div>
	);
}
