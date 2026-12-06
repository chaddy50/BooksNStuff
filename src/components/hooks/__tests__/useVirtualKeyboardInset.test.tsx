import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useVirtualKeyboardInset } from "#/components/hooks/useVirtualKeyboardInset";

type FakeVisualViewport = VisualViewport & {
	fireResize: (height: number) => void;
};

function installFakeVisualViewport(
	layoutHeight: number,
	initialVisualHeight: number,
): FakeVisualViewport {
	let height = initialVisualHeight;
	const listeners = new Set<() => void>();
	const fakeVisualViewport = {
		get height() {
			return height;
		},
		addEventListener: (_event: string, listener: () => void) => {
			listeners.add(listener);
		},
		removeEventListener: (_event: string, listener: () => void) => {
			listeners.delete(listener);
		},
		fireResize: (nextHeight: number) => {
			height = nextHeight;
			for (const listener of listeners) {
				listener();
			}
		},
	} as FakeVisualViewport;

	vi.spyOn(window, "innerHeight", "get").mockReturnValue(layoutHeight);
	Object.defineProperty(window, "visualViewport", {
		value: fakeVisualViewport,
		configurable: true,
	});
	return fakeVisualViewport;
}

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
	Object.defineProperty(window, "visualViewport", {
		value: undefined,
		configurable: true,
	});
});

describe("useVirtualKeyboardInset", () => {
	it("returns zero when the visual viewport matches the layout viewport", () => {
		installFakeVisualViewport(800, 800);

		const { result } = renderHook(() => useVirtualKeyboardInset());

		expect(result.current).toBe(0);
	});

	it("returns the occluded height once the on-screen keyboard shrinks the visual viewport", () => {
		const fakeVisualViewport = installFakeVisualViewport(800, 800);
		const { result } = renderHook(() => useVirtualKeyboardInset());

		act(() => fakeVisualViewport.fireResize(500));

		expect(result.current).toBe(300);
	});

	it("returns to zero once the on-screen keyboard closes", () => {
		const fakeVisualViewport = installFakeVisualViewport(800, 800);
		const { result } = renderHook(() => useVirtualKeyboardInset());
		act(() => fakeVisualViewport.fireResize(500));
		expect(result.current).toBe(300);

		act(() => fakeVisualViewport.fireResize(800));

		expect(result.current).toBe(0);
	});
});
