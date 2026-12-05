import { useEffect } from "react";

function isInsideTextField(target: EventTarget | null): boolean {
	const tag = (target as HTMLElement | null)?.tagName;
	return tag === "INPUT" || tag === "TEXTAREA";
}

export function useQuickSwitcherShortcut(toggle: () => void) {
	useEffect(() => {
		function handleKeyDown(event: KeyboardEvent) {
			if (event.ctrlKey && event.code === "Space") {
				event.preventDefault();
				toggle();
				return;
			}

			if (event.key === "/" && !isInsideTextField(event.target)) {
				event.preventDefault();
				toggle();
			}
		}

		window.addEventListener("keydown", handleKeyDown);
		return () => window.removeEventListener("keydown", handleKeyDown);
	}, [toggle]);
}
