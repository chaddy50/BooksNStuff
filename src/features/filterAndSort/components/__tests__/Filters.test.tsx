import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { FiltersProps } from "#/features/filterAndSort/components/Filters";
import { Filters } from "#/features/filterAndSort/components/Filters";
import { MediaItemStatus } from "#/lib/enums";
import { BLANK_FILTER_VALUE } from "#/lib/genres/constants";

vi.mock("react-i18next", () => ({
	useTranslation: () => ({ t: (key: string) => key }),
}));

const baseProps: FiltersProps = {
	subject: "items",
	selectedMediaTypes: [],
	onToggleMediaType: vi.fn(),
	selectedStatuses: [],
	onToggleStatus: vi.fn(),
	selectedPurchaseStatuses: [],
	onTogglePurchaseStatus: vi.fn(),
	completionDateMode: "none",
	onCompletionDateModeChange: vi.fn(),
	dateStart: "",
	onDateStartChange: vi.fn(),
	dateEnd: "",
	onDateEndChange: vi.fn(),
	seriesOngoingFilter: "all",
	onSeriesOngoingFilterChange: vi.fn(),
	availableTags: [],
	selectedTags: [],
	onToggleTag: vi.fn(),
	availableGenres: [],
	selectedGenres: [],
	onToggleGenre: vi.fn(),
	availableCreators: [],
	selectedCreators: [],
	onToggleCreator: vi.fn(),
};

afterEach(cleanup);

describe("Filters", () => {
	it("shows purchased filter and not series completion filter when subject is items", () => {
		render(<Filters {...baseProps} subject="items" />);
		expect(screen.getAllByText("views.form.purchased").length).toBeGreaterThan(
			0,
		);
		expect(
			screen.queryByText("views.form.seriesCompletion"),
		).not.toBeInTheDocument();
	});

	it("shows series completion filter and not purchased filter when subject is series", () => {
		render(<Filters {...baseProps} subject="series" />);
		expect(screen.getByText("views.form.seriesCompletion")).toBeInTheDocument();
		expect(screen.queryByText("views.form.purchased")).not.toBeInTheDocument();
	});

	it("shows Complete and Ongoing as the series completion filter options", () => {
		render(<Filters {...baseProps} subject="series" />);

		expect(
			screen.getByText("views.form.seriesCompletionOption.complete"),
		).toBeInTheDocument();
		expect(
			screen.getByText("views.form.seriesCompletionOption.ongoing"),
		).toBeInTheDocument();
	});

	it("calls onSeriesOngoingFilterChange with 'ongoing' when the Ongoing toggle is pressed", () => {
		const onSeriesOngoingFilterChange = vi.fn();
		render(
			<Filters
				{...baseProps}
				subject="series"
				onSeriesOngoingFilterChange={onSeriesOngoingFilterChange}
			/>,
		);

		fireEvent.click(
			screen.getByText("views.form.seriesCompletionOption.ongoing"),
		);

		expect(onSeriesOngoingFilterChange).toHaveBeenCalledWith("ongoing");
	});

	it("lists status filter options in display order", () => {
		render(<Filters {...baseProps} />);

		fireEvent.click(
			screen.getByRole("button", { name: "views.form.statuses" }),
		);

		const renderedStatuses = screen
			.getAllByRole("button")
			.map((option) => option.textContent)
			.filter((label) => label?.startsWith("status."));
		expect(renderedStatuses).toEqual([
			"status.backlog",
			"status.waiting_for_next_release",
			"status.on_hold",
			"status.next_up",
			"status.in_progress",
			"status.done",
			"status.dropped",
		]);
	});

	it("lists purchased filter options in display order, including Free", () => {
		render(<Filters {...baseProps} />);

		fireEvent.click(
			screen.getByRole("button", { name: "views.form.purchased" }),
		);

		const renderedOptions = screen
			.getAllByRole("button")
			.map((option) => option.textContent)
			.filter((label) => label?.startsWith("views.form.purchasedOption."));
		expect(renderedOptions).toEqual([
			"views.form.purchasedOption.not_purchased",
			"views.form.purchasedOption.want_to_buy",
			"views.form.purchasedOption.purchased",
			"views.form.purchasedOption.free",
		]);
	});

	it("floats already-selected statuses to the top of the open dropdown", () => {
		render(
			<Filters
				{...baseProps}
				selectedStatuses={[MediaItemStatus.NEXT_UP, MediaItemStatus.DROPPED]}
			/>,
		);

		const triggerButton = screen.getByRole("button", {
			name: "status.next_up, status.dropped",
		});
		fireEvent.click(triggerButton);

		const renderedStatuses = screen
			.getAllByRole("button")
			.filter((button) => button !== triggerButton)
			.map((option) => option.textContent)
			.filter((label) => label?.startsWith("status."));
		expect(renderedStatuses).toEqual([
			"status.next_up",
			"status.dropped",
			"status.backlog",
			"status.waiting_for_next_release",
			"status.on_hold",
			"status.in_progress",
			"status.done",
		]);
	});

	it("shows the '(No genre)' option prepended before real genres", () => {
		render(<Filters {...baseProps} availableGenres={["Fantasy"]} />);

		fireEvent.click(screen.getByRole("button", { name: "views.form.genres" }));

		const blankOption = screen.getByText("views.form.noGenreOption");
		const realGenre = screen.getByText("Fantasy");
		expect(blankOption).toBeInTheDocument();
		expect(
			blankOption.compareDocumentPosition(realGenre) &
				Node.DOCUMENT_POSITION_FOLLOWING,
		).toBeTruthy();
	});

	it("calls onToggleGenre with the blank sentinel when '(No genre)' is clicked", () => {
		const onToggleGenre = vi.fn();
		render(
			<Filters
				{...baseProps}
				availableGenres={["Fantasy"]}
				onToggleGenre={onToggleGenre}
			/>,
		);

		fireEvent.click(screen.getByRole("button", { name: "views.form.genres" }));
		fireEvent.click(screen.getByText("views.form.noGenreOption"));

		expect(onToggleGenre).toHaveBeenCalledWith(BLANK_FILTER_VALUE);
	});

	it("shows the '(No tags)' option prepended before real tags", () => {
		render(<Filters {...baseProps} availableTags={["favorites"]} />);

		fireEvent.click(screen.getByRole("button", { name: "views.form.tags" }));

		const blankOption = screen.getByText("views.form.noTagsOption");
		const realTag = screen.getByText("favorites");
		expect(blankOption).toBeInTheDocument();
		expect(
			blankOption.compareDocumentPosition(realTag) &
				Node.DOCUMENT_POSITION_FOLLOWING,
		).toBeTruthy();
	});

	it("calls onToggleTag with the blank sentinel when '(No tags)' is clicked", () => {
		const onToggleTag = vi.fn();
		render(
			<Filters
				{...baseProps}
				availableTags={["favorites"]}
				onToggleTag={onToggleTag}
			/>,
		);

		fireEvent.click(screen.getByRole("button", { name: "views.form.tags" }));
		fireEvent.click(screen.getByText("views.form.noTagsOption"));

		expect(onToggleTag).toHaveBeenCalledWith(BLANK_FILTER_VALUE);
	});

	it("hides the genre and tag sections when their available lists are empty", () => {
		render(<Filters {...baseProps} availableGenres={[]} availableTags={[]} />);
		expect(
			screen.queryByText("views.form.noGenreOption"),
		).not.toBeInTheDocument();
		expect(
			screen.queryByText("views.form.noTagsOption"),
		).not.toBeInTheDocument();
	});

	it("hides the creator filter when availableCreators is empty", () => {
		render(<Filters {...baseProps} availableCreators={[]} />);
		expect(
			screen.queryByRole("button", { name: "views.form.creatorFilter" }),
		).not.toBeInTheDocument();
	});

	it("lists available creators as multi-select options", () => {
		render(
			<Filters {...baseProps} availableCreators={["Brandon Sanderson"]} />,
		);

		fireEvent.click(
			screen.getByRole("button", { name: "views.form.creatorFilter" }),
		);

		expect(screen.getByText("Brandon Sanderson")).toBeInTheDocument();
	});

	it("calls onToggleCreator with the creator's name when an option is clicked", () => {
		const onToggleCreator = vi.fn();
		render(
			<Filters
				{...baseProps}
				availableCreators={["Brandon Sanderson"]}
				onToggleCreator={onToggleCreator}
			/>,
		);

		fireEvent.click(
			screen.getByRole("button", { name: "views.form.creatorFilter" }),
		);
		fireEvent.click(screen.getByText("Brandon Sanderson"));

		expect(onToggleCreator).toHaveBeenCalledWith("Brandon Sanderson");
	});
});
