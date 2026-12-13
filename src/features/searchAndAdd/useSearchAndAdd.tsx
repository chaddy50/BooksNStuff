import { createContext, type ReactNode, useContext, useState } from "react";

import { SearchAndAdd } from "./SearchAndAdd";
import { useSearchAndAddShortcut } from "./useSearchAndAddShortcut";

interface SearchAndAddContextValue {
	open: () => void;
	close: () => void;
	isOpen: boolean;
}

type SearchAndAddContextState = SearchAndAddContextValue | undefined;

// createContext's parameter is required, not an optional default; omitting it is a type error here.
const SearchAndAddContext = createContext<SearchAndAddContextState>(undefined); // skipcq: JS-W1042

export function SearchAndAddProvider({ children }: { children: ReactNode }) {
	const [isOpen, setIsOpen] = useState(false);

	function open() {
		setIsOpen(true);
	}

	function close() {
		setIsOpen(false);
	}

	useSearchAndAddShortcut(() => setIsOpen((current) => !current));

	return (
		<SearchAndAddContext.Provider value={{ open, close, isOpen }}>
			<SearchAndAdd isOpen={isOpen} onClose={close} />
			{children}
		</SearchAndAddContext.Provider>
	);
}

export function useSearchAndAdd(): SearchAndAddContextValue {
	const value = useContext(SearchAndAddContext);
	if (value === undefined) {
		throw new Error(
			"useSearchAndAdd must be used within a SearchAndAddProvider",
		);
	}
	return value;
}
