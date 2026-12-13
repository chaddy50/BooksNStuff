import { useNavigate } from "@tanstack/react-router";
import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import {
	ResponsiveDialog,
	ResponsiveDialogDescription,
	ResponsiveDialogHeader,
	ResponsiveDialogTitle,
} from "#/components/ui/responsive-dialog";
import { SearchFilters } from "#/features/mediaItemSearch/components/searchField/SearchFilters";
import { searchLibrary } from "#/features/searchAndAdd/searchAndAdd";
import { AddToLibrarySection } from "./components/AddToLibrarySection";
import { CreatorResultRow } from "./components/CreatorResultRow";
import { NoMatchesNote } from "./components/NoMatchesNote";
import { SavedViewResultRow } from "./components/SavedViewResultRow";
import { SeriesResultRow } from "./components/SeriesResultRow";
import { ShowMoreResultsRow } from "./components/ShowMoreResultsRow";
import { TitleResultRow } from "./components/TitleResultRow";
import type { LibraryResult, SearchType } from "./types";

interface SearchAndAddProps {
	isOpen: boolean;
	onClose: () => void;
}

const DEBOUNCE_DELAY_IN_MILLISECONDS = 400;

function renderResultRow(result: LibraryResult, isHero: boolean) {
	switch (result.kind) {
		case "title":
			return <TitleResultRow result={result} isHero={isHero} />;
		case "creator":
			return <CreatorResultRow result={result} isHero={isHero} />;
		case "series":
			return <SeriesResultRow result={result} isHero={isHero} />;
		case "view":
			return <SavedViewResultRow result={result} isHero={isHero} />;
		default:
			throw new Error(`Unhandled library result kind: ${result}`);
	}
}

function resultRouteParams(result: LibraryResult): {
	to: string;
	params: Record<string, string>;
} {
	switch (result.kind) {
		case "title":
			return {
				to: "/mediaItemDetails/$mediaItemId",
				params: { mediaItemId: String(result.id) },
			};
		case "creator":
			return {
				to: "/creator/$creatorId",
				params: { creatorId: String(result.id) },
			};
		case "series":
			return {
				to: "/series/$seriesId",
				params: { seriesId: String(result.id) },
			};
		case "view":
			return { to: "/views/$viewId", params: { viewId: String(result.id) } };
		default:
			throw new Error(`Unhandled library result kind: ${result}`);
	}
}

/** Focuses the currently-pressed filter pill, or the first one if none is pressed. */
function focusActiveFilter(filterElements: HTMLElement[]) {
	const activeFilter = filterElements.find(
		(filterElement) => filterElement.getAttribute("aria-pressed") === "true",
	);
	(activeFilter ?? filterElements[0])?.focus();
}

/** Arrow-down from the input goes to the active filter pill, or the first result if there are none. */
function moveFocusFromInputOnArrowDown(
	resultElements: HTMLElement[],
	filterElements: HTMLElement[],
) {
	if (filterElements.length > 0) {
		focusActiveFilter(filterElements);
	} else {
		resultElements[0]?.focus();
	}
}

/** Arrow-down moves from the input to the active filter pill (or the first result if there are none), from a filter pill to the first result, or from a result to the next one. */
function moveFocusOnArrowDown(
	resultElements: HTMLElement[],
	filterElements: HTMLElement[],
	isOnInput: boolean,
	isOnFilter: boolean,
	resultIndex: number,
) {
	if (isOnInput) {
		moveFocusFromInputOnArrowDown(resultElements, filterElements);
		return;
	}
	if (isOnFilter) {
		resultElements[0]?.focus();
		return;
	}
	const isOnNonLastResult =
		resultIndex >= 0 && resultIndex < resultElements.length - 1;
	if (isOnNonLastResult) {
		resultElements[resultIndex + 1]?.focus();
	}
}

/** Arrow-up moves a filter pill back to the input, the first result to the active filter pill (or the input if there are none), or any other result to the previous one. No-ops when focus isn't on a filter or a result. */
function moveFocusOnArrowUp(
	resultElements: HTMLElement[],
	filterElements: HTMLElement[],
	isOnFilter: boolean,
	resultIndex: number,
	focusInput: () => void,
) {
	if (isOnFilter) {
		focusInput();
		return;
	}
	if (resultIndex < 0) return;
	if (resultIndex === 0) {
		if (filterElements.length > 0) {
			focusActiveFilter(filterElements);
		} else {
			focusInput();
		}
		return;
	}
	resultElements[resultIndex - 1]?.focus();
}

/** Arrow-left/right cycles focus between filter pills, wrapping around, and activates the newly-focused one. No-ops when focus isn't on a filter. */
function moveFocusOnArrowLeftRight(
	key: "ArrowLeft" | "ArrowRight",
	filterElements: HTMLElement[],
	filterIndex: number,
) {
	if (filterIndex < 0) return;
	const nextIndex = key === "ArrowRight" ? filterIndex + 1 : filterIndex - 1;
	const nextFilter =
		filterElements[(nextIndex + filterElements.length) % filterElements.length];
	nextFilter?.focus();
	nextFilter?.click();
}

/** Activates the focused result row. No-ops when focus isn't on a result. */
function activateFocusedResult(
	keyboardEvent: KeyboardEvent<HTMLElement>,
	resultIndex: number,
	activeElement: HTMLElement,
) {
	if (resultIndex < 0) return;
	keyboardEvent.preventDefault();
	activeElement.click();
}

/** Roving-focus keyboard nav over the input, the filter pills, and the result/add-section rows below them. */
// skipcq: JS-R1005 - a flat key-dispatch switch; every branch already delegates its actual
// logic to an extracted move/activate function, so splitting further would only add indirection
function handleSearchAndAddKeyDown(
	keyboardEvent: KeyboardEvent<HTMLElement>,
	inputElement: HTMLInputElement | null,
) {
	const targetContainer = keyboardEvent.currentTarget as HTMLElement;
	const resultElements = Array.from(
		targetContainer.querySelectorAll<HTMLElement>("[data-result]"),
	);
	const filterElements = Array.from(
		targetContainer.querySelectorAll<HTMLElement>("[data-filter]"),
	);
	const activeElement = document.activeElement as HTMLElement;
	const isOnInput = activeElement === inputElement;
	const resultIndex = resultElements.indexOf(activeElement);
	const filterIndex = filterElements.indexOf(activeElement);
	const isOnFilter = filterIndex >= 0;

	switch (keyboardEvent.key) {
		case "ArrowDown":
			keyboardEvent.preventDefault();
			moveFocusOnArrowDown(
				resultElements,
				filterElements,
				isOnInput,
				isOnFilter,
				resultIndex,
			);
			break;
		case "ArrowUp":
			keyboardEvent.preventDefault();
			moveFocusOnArrowUp(
				resultElements,
				filterElements,
				isOnFilter,
				resultIndex,
				() => inputElement?.focus(),
			);
			break;
		case "ArrowLeft":
		case "ArrowRight":
			keyboardEvent.preventDefault();
			moveFocusOnArrowLeftRight(keyboardEvent.key, filterElements, filterIndex);
			break;
		case "Enter":
			activateFocusedResult(keyboardEvent, resultIndex, activeElement);
			break;
		default:
			break;
	}
}

type ResultsAreaState = "searching" | "results" | "no-matches" | "idle";

function resolveResultsAreaState(
	isSearching: boolean,
	hasQuery: boolean,
	hasResults: boolean,
): ResultsAreaState {
	if (isSearching) return "searching";
	if (hasResults) return "results";
	if (hasQuery) return "no-matches";
	return "idle";
}

function resultKey(result: LibraryResult): string {
	return `${result.kind}-${result.id}`;
}

/** Keeps the currently-shown results in place and appends only the ones not already shown. */
function appendAdditionalResults(
	currentResults: LibraryResult[],
	expandedResults: LibraryResult[],
): LibraryResult[] {
	const currentKeys = new Set(currentResults.map(resultKey));
	const additionalResults = expandedResults.filter(
		(result) => !currentKeys.has(resultKey(result)),
	);
	return [...currentResults, ...additionalResults];
}

/** Debounced search against the trimmed query; results/searching reset on their own once the query goes blank. */
function useLibrarySearch(
	trimmedQuery: string,
	filterType: SearchType,
): {
	results: LibraryResult[];
	isSearching: boolean;
	hasMore: boolean;
	isLoadingMore: boolean;
	loadMoreResults: () => void;
} {
	const [results, setResults] = useState<LibraryResult[]>([]);
	const [isSearching, setIsSearching] = useState(false);
	const [hasMore, setHasMore] = useState(false);
	const [isLoadingMore, setIsLoadingMore] = useState(false);
	const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

	useEffect(() => {
		if (debounceRef.current) clearTimeout(debounceRef.current);

		let isStaleRequest = false;

		if (!trimmedQuery) {
			setResults([]);
			setIsSearching(false);
			setHasMore(false);
		} else {
			setIsSearching(true);
			debounceRef.current = setTimeout(async () => {
				try {
					const data = await searchLibrary({
						data: { query: trimmedQuery, type: filterType },
					});
					if (!isStaleRequest) {
						setResults(data.results);
						setHasMore(data.hasMore);
					}
				} catch {
					if (!isStaleRequest) {
						setResults([]);
						setHasMore(false);
					}
				} finally {
					if (!isStaleRequest) setIsSearching(false);
				}
			}, DEBOUNCE_DELAY_IN_MILLISECONDS);
		}

		return () => {
			isStaleRequest = true;
			if (debounceRef.current) clearTimeout(debounceRef.current);
		};
	}, [trimmedQuery, filterType]);

	async function loadMoreResults() {
		setIsLoadingMore(true);
		try {
			const data = await searchLibrary({
				data: { query: trimmedQuery, type: filterType, isExpanded: true },
			});
			setResults((currentResults) =>
				appendAdditionalResults(currentResults, data.results),
			);
			setHasMore(false);
		} finally {
			setIsLoadingMore(false);
		}
	}

	return { results, isSearching, hasMore, isLoadingMore, loadMoreResults };
}

// skipcq: JS-R1005 - the keyboard nav, search, and hero/compact/no-matches rendering are already extracted to standalone functions and a hook; the remaining branches are the component's own result-area/search-and-add-row states, not further splittable without pure indirection
export function SearchAndAdd({ isOpen, onClose }: SearchAndAddProps) {
	const { t } = useTranslation();
	const navigate = useNavigate();
	const [query, setQuery] = useState("");
	const [filterType, setFilterType] = useState<SearchType>("all");
	const inputRef = useRef<HTMLInputElement>(null);

	const trimmedQuery = query.trim();
	const hasQuery = trimmedQuery.length > 0;
	const { results, isSearching, hasMore, isLoadingMore, loadMoreResults } =
		useLibrarySearch(trimmedQuery, filterType);
	const hasResults = results.length > 0;
	const resultsAreaState = resolveResultsAreaState(
		isSearching,
		hasQuery,
		hasResults,
	);

	useEffect(() => {
		if (isOpen) {
			setTimeout(() => inputRef.current?.focus(), 50);
		} else {
			setQuery("");
		}
	}, [isOpen]);

	function handleSelectResult(result: LibraryResult) {
		onClose();
		navigate(resultRouteParams(result) as never);
	}

	return (
		<ResponsiveDialog
			open={isOpen}
			onOpenChange={(open) => !open && onClose()}
			onKeyDown={(event) => handleSearchAndAddKeyDown(event, inputRef.current)}
			className="sm:max-w-xl p-0 gap-0"
		>
			<ResponsiveDialogHeader
				close={{ label: t("common.close"), onClick: onClose }}
			>
				<ResponsiveDialogTitle className="sr-only">
					{t("searchAndAdd.placeholder")}
				</ResponsiveDialogTitle>
			</ResponsiveDialogHeader>
			<ResponsiveDialogDescription className="sr-only">
				{t("searchAndAdd.placeholder")}
			</ResponsiveDialogDescription>

			<input
				ref={inputRef}
				type="text"
				placeholder={t("searchAndAdd.placeholder")}
				value={query}
				onChange={(event) => setQuery(event.target.value)}
				className="w-full bg-transparent px-4 py-3 text-base outline-none"
			/>

			<div className="px-4">
				<SearchFilters type={filterType} setType={setFilterType} />
			</div>

			<div
				data-testid="quick-switcher-results"
				className="min-h-24 overflow-y-auto max-h-[60dvh] px-2 pb-2"
			>
				{resultsAreaState === "searching" && (
					<p className="py-6 text-center text-sm text-muted-foreground">
						{t("searchAndAdd.searching")}
					</p>
				)}

				{resultsAreaState === "results" && (
					<div className="sticky top-0 z-10 bg-background px-2 py-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
						{t("searchAndAdd.libraryHeading")}
					</div>
				)}

				{resultsAreaState === "results" &&
					results.map((result, index) => (
						<button
							type="button"
							key={`${result.kind}-${result.id}`}
							data-result=""
							tabIndex={-1}
							onClick={() => handleSelectResult(result)}
							className="block w-full rounded-md p-2 text-left hover:bg-accent focus:bg-accent focus:outline-none"
						>
							{renderResultRow(result, index === 0)}
						</button>
					))}

				{resultsAreaState === "results" && hasMore && (
					<button
						type="button"
						data-result=""
						tabIndex={-1}
						disabled={isLoadingMore}
						onClick={() => loadMoreResults()}
						className="block w-full rounded-md p-2 hover:bg-accent focus:bg-accent focus:outline-none disabled:pointer-events-none disabled:opacity-50"
					>
						<ShowMoreResultsRow />
					</button>
				)}

				{resultsAreaState === "no-matches" && (
					<NoMatchesNote query={trimmedQuery} />
				)}

				{hasQuery && (
					<AddToLibrarySection
						query={trimmedQuery}
						filterType={filterType}
						onClose={onClose}
					/>
				)}
			</div>
		</ResponsiveDialog>
	);
}
