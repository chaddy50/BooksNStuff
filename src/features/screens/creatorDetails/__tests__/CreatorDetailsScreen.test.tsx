import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { CreatorDetailsScreen } from "#/features/screens/creatorDetails/CreatorDetailsScreen";
import type { CreatorDetails } from "#/features/screens/creatorDetails/creatorDetails";

const creatorDetailsFixture: CreatorDetails = {
	id: 1,
	name: "Test Creator",
	biography: null,
	items: [],
} as unknown as CreatorDetails;

const historyBack = vi.fn();

vi.mock("react-i18next", () => ({
	useTranslation: () => ({ t: (key: string) => key }),
}));

vi.mock("@tanstack/react-router", () => ({
	getRouteApi: () => ({ useLoaderData: () => creatorDetailsFixture }),
	useRouter: () => ({ history: { back: historyBack } }),
}));

vi.mock("#/features/screens/creatorDetails/creatorDetails", () => ({
	deleteCreator: vi.fn(),
}));

const toast = vi.fn();
vi.mock("#/components/hooks/useToast", () => ({
	useToast: () => ({ toast }),
}));

vi.mock("#/features/navigation/topBar/TopBar", () => ({
	TopBar: (props: { right?: React.ReactNode }) => <div>{props.right}</div>,
}));

vi.mock("#/features/screens/creatorDetails/components/CreatorInfo", () => ({
	CreatorInfo: () => <div data-testid="creator-info" />,
}));

vi.mock("#/features/screens/creatorDetails/components/CreatorItems", () => ({
	CreatorItems: () => <div data-testid="creator-items" />,
}));

afterEach(() => {
	cleanup();
	historyBack.mockClear();
	toast.mockClear();
});

describe("CreatorDetailsScreen", () => {
	it("returns to the previous page after successfully deleting the creator", async () => {
		const { deleteCreator } = await import(
			"#/features/screens/creatorDetails/creatorDetails"
		);
		vi.mocked(deleteCreator).mockResolvedValueOnce(undefined);

		render(<CreatorDetailsScreen />);
		fireEvent.click(screen.getByText("creatorDetails.delete"));

		await vi.waitFor(() => expect(historyBack).toHaveBeenCalled());
		expect(toast).not.toHaveBeenCalled();
	});

	it("shows a destructive toast and does not navigate when deleting the creator fails", async () => {
		const { deleteCreator } = await import(
			"#/features/screens/creatorDetails/creatorDetails"
		);
		vi.mocked(deleteCreator).mockRejectedValueOnce(new Error("network down"));

		render(<CreatorDetailsScreen />);
		fireEvent.click(screen.getByText("creatorDetails.delete"));

		await vi.waitFor(() =>
			expect(toast).toHaveBeenCalledWith("creatorDetails.deleteFailed", {
				variant: "destructive",
			}),
		);
		expect(historyBack).not.toHaveBeenCalled();
	});
});
