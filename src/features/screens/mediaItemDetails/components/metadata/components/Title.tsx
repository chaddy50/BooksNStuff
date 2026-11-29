import { TypeBadge } from "#/components/TypeBadge";
import type { MediaItemDetails } from "#/features/screens/mediaItemDetails/mediaItemDetails";
import { cn } from "#/lib/utils";

interface TitleProps {
	mediaItemDetails: MediaItemDetails;
	className?: string;
}

export function Title(props: TitleProps) {
	const { mediaItemDetails, className } = props;
	return (
		<h1 className={cn("text-3xl font-bold leading-tight", className)}>
			{mediaItemDetails.title}{" "}
			<TypeBadge
				type={mediaItemDetails.type}
				className="inline-flex align-middle"
			/>
		</h1>
	);
}
