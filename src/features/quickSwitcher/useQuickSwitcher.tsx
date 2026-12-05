import { createContext, type ReactNode, useContext, useState } from "react";

import { QuickSwitcher } from "./QuickSwitcher";
import { useQuickSwitcherShortcut } from "./useQuickSwitcherShortcut";

interface QuickSwitcherContextValue {
	open: () => void;
	close: () => void;
	isOpen: boolean;
}

type QuickSwitcherContextState = QuickSwitcherContextValue | undefined;

// createContext's parameter is required, not an optional default; omitting it is a type error here.
const QuickSwitcherContext =
	createContext<QuickSwitcherContextState>(undefined); // skipcq: JS-W1042

export function QuickSwitcherProvider({ children }: { children: ReactNode }) {
	const [isOpen, setIsOpen] = useState(false);

	function open() {
		setIsOpen(true);
	}

	function close() {
		setIsOpen(false);
	}

	useQuickSwitcherShortcut(() => setIsOpen((current) => !current));

	return (
		<QuickSwitcherContext.Provider value={{ open, close, isOpen }}>
			<QuickSwitcher isOpen={isOpen} onClose={close} />
			{children}
		</QuickSwitcherContext.Provider>
	);
}

export function useQuickSwitcher(): QuickSwitcherContextValue {
	const value = useContext(QuickSwitcherContext);
	if (value === undefined) {
		throw new Error(
			"useQuickSwitcher must be used within a QuickSwitcherProvider",
		);
	}
	return value;
}
