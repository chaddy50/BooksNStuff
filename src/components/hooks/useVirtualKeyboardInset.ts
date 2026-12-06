import { useEffect, useState } from "react";

export function useVirtualKeyboardInset(): number {
	const [inset, setInset] = useState(0);

	useEffect(() => {
		if (!window.visualViewport) {
			return undefined;
		}

		function updateInset() {
			const visualViewportHeight =
				window.visualViewport?.height ?? window.innerHeight;
			setInset(Math.max(0, window.innerHeight - visualViewportHeight));
		}

		function removeViewportListeners() {
			window.visualViewport?.removeEventListener("resize", updateInset);
			window.visualViewport?.removeEventListener("scroll", updateInset);
		}

		updateInset();
		window.visualViewport.addEventListener("resize", updateInset);
		window.visualViewport.addEventListener("scroll", updateInset);
		return removeViewportListeners;
	}, []);

	return inset;
}
