import { useNavigate } from "@tanstack/react-router";
import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import {
	ResponsiveDialog,
	ResponsiveDialogDescription,
	ResponsiveDialogTitle,
} from "#/components/ui/responsive-dialog";
import { SearchPopup } from "#/features/mediaItemSearch/MediaItemSearchPopup";
import { searchQuickSwitcher } from "#/features/quickSwitcher/quickSwitcher";
import { CreatorResultRow } from "./components/CreatorResultRow";
import { NoMatchesNote } from "./components/NoMatchesNote";
import { SavedViewResultRow } from "./components/SavedViewResultRow";
import { SearchAndAddRow } from "./components/SearchAndAddRow";
import { SeriesResultRow } from "./components/SeriesResultRow";
import { ShowMoreResultsRow } from "./components/ShowMoreResultsRow";
import { TitleResultRow } from "./components/TitleResultRow";
import type { QuickSwitcherResult } from "./types";

interface QuickSwitcherProps {
	isOpen: boolean;
	onClose: () => void;
}

const DEBOUNCE_DELAY_IN_MILLISECONDS = 400;

function renderResultRow(result: QuickSwitcherResult, isHero: boolean) {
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
			throw new Error(`Unhandled quick switcher result kind: ${result}`);
	}
}

function resultRouteParams(result: QuickSwitcherResult): {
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
			throw new Error(`Unhandled quick switcher result kind: ${result}`);
	}
}

/** Arrow-down moves from the input to the first result, or to the next result. */
function moveFocusOnArrowDown(
	resultElements: HTMLElement[],
	isOnInput: boolean,
	resultIndex: number,
) {
	if (isOnInput) {
		resultElements[0]?.focus();
		return;
	}
	if (resultIndex >= 0 && resultIndex < resultElements.length - 1) {
		resultElements[resultIndex + 1]?.focus();
	}
}

/** Arrow-up moves to the previous result, or back to the input from the first one. No-ops when focus isn't on a result. */
function moveFocusOnArrowUp(
	resultElements: HTMLElement[],
	resultIndex: number,
	focusInput: () => void,
) {
	if (resultIndex < 0) return;
	if (resultIndex === 0) {
		focusInput();
		return;
	}
	resultElements[resultIndex - 1]?.focus();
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

/** Roving-focus keyboard nav over the input and the result/search-and-add rows below it. */
function handleQuickSwitcherKeyDown(
	keyboardEvent: KeyboardEvent<HTMLElement>,
	inputElement: HTMLInputElement | null,
) {
	const targetContainer = keyboardEvent.currentTarget as HTMLElement;
	const resultElements = Array.from(
		targetContainer.querySelectorAll<HTMLElement>("[data-result]"),
	);
	const activeElement = document.activeElement as HTMLElement;
	const isOnInput = activeElement === inputElement;
	const resultIndex = resultElements.indexOf(activeElement);

	switch (keyboardEvent.key) {
		case "ArrowDown":
			keyboardEvent.preventDefault();
			moveFocusOnArrowDown(resultElements, isOnInput, resultIndex);
			break;
		case "ArrowUp":
			keyboardEvent.preventDefault();
			moveFocusOnArrowUp(resultElements, resultIndex, () =>
				inputElement?.focus(),
			);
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

function resultKey(result: QuickSwitcherResult): string {
	return `${result.kind}-${result.id}`;
}

/** Keeps the currently-shown results in place and appends only the ones not already shown. */
function appendAdditionalResults(
	currentResults: QuickSwitcherResult[],
	expandedResults: QuickSwitcherResult[],
): QuickSwitcherResult[] {
	const currentKeys = new Set(currentResults.map(resultKey));
	const additionalResults = expandedResults.filter(
		(result) => !currentKeys.has(resultKey(result)),
	);
	return [...currentResults, ...additionalResults];
}

/** Debounced search against the trimmed query; results/searching reset on their own once the query goes blank. */
function useQuickSwitcherSearch(trimmedQuery: string): {
	results: QuickSwitcherResult[];
	isSearching: boolean;
	hasMore: boolean;
	isLoadingMore: boolean;
	loadMoreResults: () => void;
} {
	const [results, setResults] = useState<QuickSwitcherResult[]>([]);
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
					const data = await searchQuickSwitcher({
						data: { query: trimmedQuery },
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
	}, [trimmedQuery]);

	async function loadMoreResults() {
		setIsLoadingMore(true);
		try {
			const data = await searchQuickSwitcher({
				data: { query: trimmedQuery, isExpanded: true },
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
export function QuickSwitcher({ isOpen, onClose }: QuickSwitcherProps) {
	const { t } = useTranslation();
	const navigate = useNavigate();
	const [query, setQuery] = useState("");
	const [isAddItemPopupOpen, setIsAddItemPopupOpen] = useState(false);
	const [addItemQuery, setAddItemQuery] = useState("");
	const inputRef = useRef<HTMLInputElement>(null);

	const trimmedQuery = query.trim();
	const hasQuery = trimmedQuery.length > 0;
	const { results, isSearching, hasMore, isLoadingMore, loadMoreResults } =
		useQuickSwitcherSearch(trimmedQuery);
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

	function handleSelectResult(result: QuickSwitcherResult) {
		onClose();
		navigate(resultRouteParams(result) as never);
	}

	function handleSearchAndAdd() {
		setAddItemQuery(trimmedQuery);
		setIsAddItemPopupOpen(true);
		onClose();
	}

	return (
		<>
			<ResponsiveDialog
				open={isOpen}
				onOpenChange={(open) => !open && onClose()}
				onKeyDown={(event) =>
					handleQuickSwitcherKeyDown(event, inputRef.current)
				}
				className="sm:max-w-xl p-0 gap-0"
			>
				<ResponsiveDialogTitle className="sr-only">
					{t("quickSwitcher.placeholder")}
				</ResponsiveDialogTitle>
				<ResponsiveDialogDescription className="sr-only">
					{t("quickSwitcher.placeholder")}
				</ResponsiveDialogDescription>

				<input
					ref={inputRef}
					type="text"
					placeholder={t("quickSwitcher.placeholder")}
					value={query}
					onChange={(event) => setQuery(event.target.value)}
					className="w-full bg-transparent px-4 py-3 text-base outline-none"
				/>

				<div
					data-testid="quick-switcher-results"
					className="min-h-24 overflow-y-auto max-h-[60vh] px-2 py-2"
				>
					{resultsAreaState === "searching" && (
						<p className="py-6 text-center text-sm text-muted-foreground">
							{t("quickSwitcher.searching")}
						</p>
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
				</div>

				{/* Always mounted (not just once hasQuery) so opening the dialog
				    already reserves this row's height — otherwise the first
				    keystroke would visibly grow the dialog to make room for it. */}
				<div className="px-2 pb-2">
					<button
						type="button"
						data-result={hasQuery ? "" : undefined}
						tabIndex={-1}
						aria-hidden={!hasQuery}
						onClick={hasQuery ? handleSearchAndAdd : undefined}
						className={`block w-full rounded-md ring-offset-background focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 ${
							hasQuery ? "" : "invisible pointer-events-none"
						}`}
					>
						<SearchAndAddRow query={trimmedQuery} />
					</button>
				</div>
			</ResponsiveDialog>

			<SearchPopup
				isOpen={isAddItemPopupOpen}
				onClose={() => setIsAddItemPopupOpen(false)}
				initialQuery={addItemQuery}
			/>
		</>
	);
}
