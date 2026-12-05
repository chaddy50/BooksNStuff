import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { InitialsAvatar } from "#/components/InitialsAvatar";

afterEach(cleanup);

describe("InitialsAvatar", () => {
	it("renders the first letter of the first and last name segments", () => {
		render(<InitialsAvatar name="N.K. Jemisin" />);
		expect(screen.getByText("NJ")).toBeInTheDocument();
	});

	it("renders the first letter of each word for a two-word name", () => {
		render(<InitialsAvatar name="Science Fiction" />);
		expect(screen.getByText("SF")).toBeInTheDocument();
	});

	it("renders the first two letters for a single-word name", () => {
		render(<InitialsAvatar name="Horror" />);
		expect(screen.getByText("HO")).toBeInTheDocument();
	});

	it("renders without crashing for a blank name", () => {
		const { container } = render(<InitialsAvatar name="   " />);
		expect(container.textContent).toBe("");
	});

	it("renders at the default size when no size prop is given", () => {
		render(<InitialsAvatar name="Horror" />);
		expect(screen.getByText("HO")).toHaveClass("size-14");
	});

	it("renders smaller when size is 'sm'", () => {
		render(<InitialsAvatar name="Horror" size="sm" />);
		const avatar = screen.getByText("HO");
		expect(avatar).toHaveClass("size-7");
		expect(avatar).not.toHaveClass("size-14");
	});
});
