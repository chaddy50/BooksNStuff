import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { TooltipProvider } from "#/components/ui/tooltip";
import { ResourceLinkCard } from "../ResourceLinkCard";

vi.mock("react-i18next", () => ({
	useTranslation: () => ({
		t: (key: string, options?: { title?: string }) =>
			options?.title ? `${key} ${options.title}` : key,
	}),
}));

afterEach(cleanup);

const RESOURCE_LINK = {
	id: 1,
	url: "https://newyorker.com/darcy",
	title: "Why Mr. Darcy Still Works",
};

function renderCard(onRemove = vi.fn(), isRemoving = false) {
	return render(
		<TooltipProvider>
			<ResourceLinkCard
				resourceLink={RESOURCE_LINK}
				onRemove={onRemove}
				isRemoving={isRemoving}
			/>
		</TooltipProvider>,
	);
}

describe("ResourceLinkCard", () => {
	it("renders the title, hostname, and a link to the raw url opening in a new tab", () => {
		renderCard();

		expect(screen.getByText("Why Mr. Darcy Still Works")).toBeInTheDocument();
		expect(screen.getByText("newyorker.com")).toBeInTheDocument();

		const link = screen.getByRole("link");
		expect(link).toHaveAttribute("href", "https://newyorker.com/darcy");
		expect(link).toHaveAttribute("target", "_blank");
		expect(link).toHaveAttribute("rel", "noopener noreferrer");
	});

	it("falls back to a generic icon when the favicon image fails to load", () => {
		renderCard();

		const favicon = screen.getByRole("img", { hidden: true });
		expect(favicon).toBeInTheDocument();

		fireEvent.error(favicon);

		expect(favicon).not.toBeInTheDocument();
		expect(screen.getByTestId("favicon-fallback-icon")).toBeInTheDocument();
	});

	it("calls onRemove without navigating when the remove control is clicked", () => {
		const onRemove = vi.fn();
		renderCard(onRemove);

		fireEvent.click(
			screen.getByLabelText(
				"relatedItems.removeLink Why Mr. Darcy Still Works",
			),
		);

		expect(onRemove).toHaveBeenCalled();
	});

	it("disables the remove control while removing", () => {
		renderCard(vi.fn(), true);

		expect(
			screen.getByLabelText(
				"relatedItems.removeLink Why Mr. Darcy Still Works",
			),
		).toBeDisabled();
	});
});
