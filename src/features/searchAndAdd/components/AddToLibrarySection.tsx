import { Plus, Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import type { ExternalSearchResult } from "#/features/mediaItemSearch/api/types";
import { CreateCustomItemDialog } from "#/features/mediaItemSearch/components/CreateCustomItemDialog";
import { SearchResults } from "#/features/mediaItemSearch/components/searchResults/SearchResults";
import { searchMedia } from "#/features/mediaItemSearch/mediaItemSearch";
import type { SearchType } from "../types";

const DEBOUNCE_DELAY_IN_MILLISECONDS = 400;

interface AddToLibrarySectionProps {
	query: string;
	filterType: SearchType;
	onClose: () => void;
}

export function AddToLibrarySection(props: AddToLibrarySectionProps) {
	const { query, filterType, onClose } = props;
	const { t } = useTranslation();
	const [isExpanded, setIsExpanded] = useState(false);
	const [results, setResults] = useState<ExternalSearchResult[]>([]);
	const [isSearching, setIsSearching] = useState(false);
	const [isCreateDialogOpen, setIsCreateDialogOpen] = useState(false);
	const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

	useEffect(() => {
		if (!query.trim()) setIsExpanded(false);
	}, [query]);

	// Lazy by design: the external search never fires just because the dialog
	// is open or the user is typing — only once this section is actually
	// expanded, since (unlike the library query) it hits real third-party APIs.
	useEffect(() => {
		if (debounceRef.current) clearTimeout(debounceRef.current);

		let isStaleRequest = false;

		if (isExpanded && query.trim()) {
			setIsSearching(true);
			debounceRef.current = setTimeout(async () => {
				try {
					const data = await searchMedia({
						data: { query: query.trim(), type: filterType },
					});
					if (!isStaleRequest) setResults(data);
				} catch {
					if (!isStaleRequest) setResults([]);
				} finally {
					if (!isStaleRequest) setIsSearching(false);
				}
			}, DEBOUNCE_DELAY_IN_MILLISECONDS);
		}

		return () => {
			isStaleRequest = true;
			if (debounceRef.current) clearTimeout(debounceRef.current);
		};
	}, [isExpanded, query, filterType]);

	return (
		<>
			<div className="my-2 border-t border-border" />
			<div className="sticky top-0 z-10 bg-background px-2 py-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
				{t("searchAndAdd.addSectionHeading")}
			</div>

			{!isExpanded && (
				<button
					type="button"
					data-result=""
					tabIndex={-1}
					onClick={() => setIsExpanded(true)}
					className="flex w-full items-center justify-center gap-2 rounded-md p-2 text-sm font-medium hover:bg-accent focus:bg-accent focus:outline-none"
				>
					<Search className="size-4" />
					{t("searchAndAdd.addSectionSearchLabel")}
				</button>
			)}

			{isExpanded && (
				<>
					<SearchResults
						isSearching={isSearching}
						query={query}
						results={results}
						onClose={onClose}
					/>

					<button
						type="button"
						data-result=""
						tabIndex={-1}
						onClick={() => setIsCreateDialogOpen(true)}
						className="flex w-full items-center gap-3 rounded-md p-2 text-left text-sm text-muted-foreground hover:bg-accent focus:bg-accent focus:outline-none"
					>
						<Plus className="size-4" />
						{t("searchAndAdd.createCustomRow", { query })}
					</button>
				</>
			)}

			<CreateCustomItemDialog
				isOpen={isCreateDialogOpen}
				onClose={() => setIsCreateDialogOpen(false)}
				initialTitle={query}
				initialType={filterType !== "all" ? filterType : null}
			/>
		</>
	);
}
