import type { ReactNode } from "react";

interface DetailsHeaderBackdropProps {
	children: ReactNode;
}

export function DetailsHeaderBackdrop(props: DetailsHeaderBackdropProps) {
	const { children } = props;

	return (
		<div className="rounded-xl border border-border bg-muted/60 shadow-sm overflow-hidden p-4 md:p-5">
			{children}
		</div>
	);
}
