// @vitest-environment jsdom
// src/routes/** is not in the config's jsdom globs, and this suite renders the layout.

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@tanstack/react-router", () => ({
	createFileRoute: () => (options: unknown) => options,
	Outlet: () => <div data-testid="outlet" />,
	redirect: vi.fn(),
}));

vi.mock("#/features/screens/auth/checkSession", () => ({
	checkSession: vi.fn(),
}));

vi.mock("#/features/quickSwitcher/useQuickSwitcher", () => ({
	QuickSwitcherProvider: ({ children }: { children: React.ReactNode }) => (
		<div data-testid="quick-switcher-provider">{children}</div>
	),
}));

// `createFileRoute` is stubbed above to hand back its options object, so the route's
// real type no longer describes what this import actually holds.
const routeModule = (await import("#/routes/_authenticated")) as unknown as {
	Route: { component: () => React.ReactElement };
};
const AuthenticatedLayout = routeModule.Route.component;

afterEach(cleanup);

describe("AuthenticatedLayout", () => {
	it("wraps the outlet in the QuickSwitcherProvider", () => {
		render(<AuthenticatedLayout />);

		const provider = screen.getByTestId("quick-switcher-provider");
		expect(provider).toContainElement(screen.getByTestId("outlet"));
	});
});
