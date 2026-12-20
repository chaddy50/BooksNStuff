import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
	cleanup,
	fireEvent,
	render,
	screen,
	waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
	createCreator,
	deleteCreator,
	getCreatorsWithUsage,
	mergeCreators,
	renameCreator,
} from "#/features/screens/creatorDetails/creatorDetails";
import { CreatorsSection } from "#/features/screens/settings/components/CreatorsSection";
import type { TaxonomyEntry } from "#/lib/taxonomy";

vi.mock("react-i18next", () => ({
	useTranslation: () => ({
		t: (key: string, options?: { count?: number; name?: string }) => {
			const interpolations: string[] = [];
			if (options?.name !== undefined) {
				interpolations.push(options.name);
			}
			if (options?.count !== undefined) {
				interpolations.push(String(options.count));
			}
			if (interpolations.length === 0) {
				return key;
			}
			return `${key}:${interpolations.join(":")}`;
		},
	}),
}));

vi.mock("#/features/screens/creatorDetails/creatorDetails", () => ({
	getCreatorsWithUsage: vi.fn(),
	createCreator: vi.fn(),
	renameCreator: vi.fn(),
	deleteCreator: vi.fn(),
	mergeCreators: vi.fn(),
}));

const routerInvalidate = vi.fn();

vi.mock("@tanstack/react-router", () => ({
	useRouter: () => ({ invalidate: routerInvalidate }),
}));

const creatorFixtures: TaxonomyEntry[] = [
	{ id: 1, name: "Ann Leckie", itemCount: 2 },
	{ id: 2, name: "Brandon Sanderson", itemCount: 0 },
];

function renderCreatorsSection() {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	});
	const invalidateQueriesSpy = vi.spyOn(queryClient, "invalidateQueries");
	const renderResult = render(
		<QueryClientProvider client={queryClient}>
			<CreatorsSection />
		</QueryClientProvider>,
	);
	return { ...renderResult, queryClient, invalidateQueriesSpy };
}

/** Waits for the creator query to resolve so the rows are on screen. */
async function waitForCreatorRows() {
	await waitFor(() => {
		expect(screen.getByText("Ann Leckie")).toBeInTheDocument();
	});
}

function getCreateInput() {
	return screen.getByPlaceholderText("settings.creators.newPlaceholder");
}

beforeEach(() => {
	vi.clearAllMocks();
	vi.mocked(getCreatorsWithUsage).mockResolvedValue(creatorFixtures);
	vi.mocked(createCreator).mockResolvedValue({ status: "ok" });
	vi.mocked(renameCreator).mockResolvedValue({ status: "ok" });
	vi.mocked(deleteCreator).mockResolvedValue(undefined);
	vi.mocked(mergeCreators).mockResolvedValue(undefined);
});

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
});

describe("CreatorsSection", () => {
	it("renders the user's creators from getCreatorsWithUsage under the creators prefix", async () => {
		renderCreatorsSection();

		await waitForCreatorRows();
		expect(getCreatorsWithUsage).toHaveBeenCalled();
		expect(screen.getByText("Brandon Sanderson")).toBeInTheDocument();
		expect(
			screen.getByText("settings.creators.usageCount:2"),
		).toBeInTheDocument();
		expect(
			screen.getByText("settings.creators.usageCount:0"),
		).toBeInTheDocument();
		expect(getCreateInput()).toBeInTheDocument();
	});

	it("renders the empty state when the user has no creators", async () => {
		vi.mocked(getCreatorsWithUsage).mockResolvedValue([]);
		renderCreatorsSection();

		await waitFor(() => {
			expect(screen.getByText("settings.creators.empty")).toBeInTheDocument();
		});
		expect(screen.queryByText("Ann Leckie")).toBeNull();
	});

	it("creates a creator through createCreator", async () => {
		renderCreatorsSection();

		await waitForCreatorRows();
		fireEvent.change(getCreateInput(), {
			target: { value: "Ursula K. Le Guin" },
		});
		fireEvent.click(screen.getByText("settings.taxonomy.add"));

		await waitFor(() => {
			expect(createCreator).toHaveBeenCalledWith({
				data: { name: "Ursula K. Le Guin" },
			});
		});
	});

	it("renames a creator through renameCreator", async () => {
		renderCreatorsSection();

		await waitForCreatorRows();
		fireEvent.click(screen.getAllByLabelText("settings.taxonomy.rename")[0]);
		fireEvent.change(screen.getByDisplayValue("Ann Leckie"), {
			target: { value: "Ursula K. Le Guin" },
		});
		fireEvent.click(screen.getByText("settings.taxonomy.save"));

		await waitFor(() => {
			expect(renameCreator).toHaveBeenCalledWith({
				data: { creatorId: 1, name: "Ursula K. Le Guin" },
			});
		});
	});

	it("deletes a creator through deleteCreator", async () => {
		renderCreatorsSection();

		await waitForCreatorRows();
		fireEvent.click(screen.getAllByLabelText("settings.taxonomy.delete")[0]);
		await waitFor(() => {
			expect(
				screen.getByText(
					"settings.creators.deleteInUseDescription:Ann Leckie:2",
				),
			).toBeInTheDocument();
		});
		fireEvent.click(screen.getByText("settings.taxonomy.confirmDelete"));

		await waitFor(() => {
			expect(deleteCreator).toHaveBeenCalledWith({ data: { creatorId: 1 } });
		});
	});

	it("merges a creator through mergeCreators", async () => {
		renderCreatorsSection();

		await waitForCreatorRows();
		fireEvent.click(screen.getAllByLabelText("settings.taxonomy.merge")[0]);
		await waitFor(() => {
			expect(
				screen.getByRole("button", { name: "Brandon Sanderson" }),
			).toBeInTheDocument();
		});
		fireEvent.click(screen.getByRole("button", { name: "Brandon Sanderson" }));
		fireEvent.click(screen.getByText("settings.taxonomy.confirmMerge"));

		await waitFor(() => {
			expect(mergeCreators).toHaveBeenCalledWith({
				data: { sourceCreatorId: 1, targetCreatorId: 2 },
			});
		});
	});

	it("invalidates the creator consumers after a mutation", async () => {
		const { invalidateQueriesSpy } = renderCreatorsSection();

		await waitForCreatorRows();
		fireEvent.change(getCreateInput(), {
			target: { value: "Ursula K. Le Guin" },
		});
		fireEvent.click(screen.getByText("settings.taxonomy.add"));

		await waitFor(() => {
			expect(routerInvalidate).toHaveBeenCalled();
		});
		expect(invalidateQueriesSpy).toHaveBeenCalledWith({
			queryKey: ["creatorsWithUsage"],
		});
		expect(invalidateQueriesSpy).toHaveBeenCalledWith({
			queryKey: ["creators"],
		});
		expect(invalidateQueriesSpy).toHaveBeenCalledWith({ queryKey: ["views"] });
	});
});
