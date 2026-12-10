import { useState } from "react";
import type {
	FilterAndSortOptions,
	ItemSortField,
	SeriesSortField,
	SortDirection,
	ViewSubject,
} from "#/database/schema";
import type {
	MediaItemStatus,
	MediaItemType,
	PurchaseStatus,
} from "#/lib/enums";
import type {
	CompletionDateMode,
	FiltersProps,
	SeriesOngoingFilter,
} from "./components/Filters";
import type { SortingOptionsProps } from "./components/SortingOptions";

export function useFilterAndSortFormState(
	initialSubject: ViewSubject,
	initialFilters: FilterAndSortOptions = {},
	availableTags: string[] = [],
	availableGenres: string[] = [],
	availableCreators: string[] = [],
) {
	const [subject, setSubject] = useState<ViewSubject>(initialSubject);
	const [selectedMediaTypes, setSelectedMediaTypes] = useState<MediaItemType[]>(
		initialFilters.mediaTypes ?? [],
	);
	const [selectedStatuses, setSelectedStatuses] = useState<MediaItemStatus[]>(
		initialFilters.statuses ?? [],
	);
	const [selectedPurchaseStatuses, setSelectedPurchaseStatuses] = useState<
		PurchaseStatus[]
	>(initialFilters.purchaseStatuses ?? []);
	const [completionDateMode, setCompletionDateMode] =
		useState<CompletionDateMode>(
			initialFilters.completedThisYear
				? "this-year"
				: initialFilters.completedDateStart !== undefined ||
						initialFilters.completedDateEnd !== undefined
					? "range"
					: "none",
		);
	const [dateStart, setDateStart] = useState(
		initialFilters.completedDateStart ?? "",
	);
	const [dateEnd, setDateEnd] = useState(initialFilters.completedDateEnd ?? "");
	const [seriesOngoingFilter, setSeriesOngoingFilter] =
		useState<SeriesOngoingFilter>(
			initialFilters.isSeriesOngoing === true
				? "ongoing"
				: initialFilters.isSeriesOngoing === false
					? "complete"
					: "all",
		);
	const [selectedTags, setSelectedTags] = useState<string[]>(
		initialFilters.tags ?? [],
	);
	const [selectedGenres, setSelectedGenres] = useState<string[]>(
		initialFilters.genres ?? [],
	);
	const [selectedCreators, setSelectedCreators] = useState<string[]>(
		initialFilters.creators ?? [],
	);
	const [sortBy, setSortBy] = useState<ItemSortField | SeriesSortField>(
		initialFilters.sortBy ?? (initialSubject === "series" ? "name" : "series"),
	);
	const [sortDirection, setSortDirection] = useState<SortDirection>(
		initialFilters.sortDirection ?? "asc",
	);

	function toggleMediaType(type: MediaItemType) {
		setSelectedMediaTypes((previous) =>
			previous.includes(type)
				? previous.filter((t) => t !== type)
				: [...previous, type],
		);
	}

	function toggleStatus(status: MediaItemStatus) {
		setSelectedStatuses((previous) =>
			previous.includes(status)
				? previous.filter((s) => s !== status)
				: [...previous, status],
		);
	}

	function togglePurchaseStatus(status: PurchaseStatus) {
		setSelectedPurchaseStatuses((previous) =>
			previous.includes(status)
				? previous.filter((s) => s !== status)
				: [...previous, status],
		);
	}

	function toggleTag(tag: string) {
		setSelectedTags((previous) =>
			previous.includes(tag)
				? previous.filter((t) => t !== tag)
				: [...previous, tag],
		);
	}

	function toggleGenre(genre: string) {
		setSelectedGenres((previous) =>
			previous.includes(genre)
				? previous.filter((g) => g !== genre)
				: [...previous, genre],
		);
	}

	function toggleCreator(creator: string) {
		setSelectedCreators((previous) =>
			previous.includes(creator)
				? previous.filter((c) => c !== creator)
				: [...previous, creator],
		);
	}

	function onSubjectChanged(newSubject: ViewSubject) {
		setSubject(newSubject);
		setSelectedStatuses([]);
		setSortBy(newSubject === "series" ? "name" : "title");
		setSortDirection("asc");
	}

	function buildFilters(): FilterAndSortOptions {
		const filters: FilterAndSortOptions = {};

		if (selectedMediaTypes.length > 0) {
			filters.mediaTypes = selectedMediaTypes;
		}
		if (selectedStatuses.length > 0) {
			filters.statuses = selectedStatuses;
		}

		if (subject === "items") {
			if (selectedPurchaseStatuses.length > 0) {
				filters.purchaseStatuses = selectedPurchaseStatuses;
			}

			if (completionDateMode === "this-year") {
				filters.completedThisYear = true;
			} else if (completionDateMode === "range") {
				if (dateStart !== "") {
					filters.completedDateStart = dateStart;
				}
				if (dateEnd !== "") {
					filters.completedDateEnd = dateEnd;
				}
			}

			if (selectedTags.length > 0) {
				filters.tags = selectedTags;
			}

			if (selectedGenres.length > 0) {
				filters.genres = selectedGenres;
			}

			if (selectedCreators.length > 0) {
				filters.creators = selectedCreators;
			}
		}

		if (subject === "series") {
			if (seriesOngoingFilter === "ongoing") {
				filters.isSeriesOngoing = true;
			} else if (seriesOngoingFilter === "complete") {
				filters.isSeriesOngoing = false;
			}
		}

		filters.sortBy = sortBy;
		filters.sortDirection = sortDirection;

		return filters;
	}

	const filtersProps: FiltersProps = {
		subject,
		selectedMediaTypes,
		onToggleMediaType: toggleMediaType,
		selectedStatuses,
		onToggleStatus: toggleStatus,
		selectedPurchaseStatuses,
		onTogglePurchaseStatus: togglePurchaseStatus,
		completionDateMode,
		onCompletionDateModeChange: setCompletionDateMode,
		dateStart,
		onDateStartChange: setDateStart,
		dateEnd,
		onDateEndChange: setDateEnd,
		seriesOngoingFilter,
		onSeriesOngoingFilterChange: setSeriesOngoingFilter,
		availableTags,
		selectedTags,
		onToggleTag: toggleTag,
		availableGenres,
		selectedGenres,
		onToggleGenre: toggleGenre,
		availableCreators,
		selectedCreators,
		onToggleCreator: toggleCreator,
	};

	const sortingProps: SortingOptionsProps = {
		subject,
		sortBy,
		onSortByChange: setSortBy,
		sortDirection,
		onSortDirectionChange: setSortDirection,
	};

	return {
		subject,
		onSubjectChanged,
		filtersProps,
		sortingProps,
		buildFilters,
	};
}
