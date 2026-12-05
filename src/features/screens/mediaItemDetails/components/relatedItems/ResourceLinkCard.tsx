import { Link2, X } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import { Button } from "#/components/ui/button";
import type { ResourceLink } from "#/features/screens/mediaItemDetails/resourceLinks";

interface ResourceLinkCardProps {
	resourceLink: ResourceLink;
	onRemove: () => void;
	isRemoving: boolean;
}

function FaviconImage({ hostname }: { hostname: string }) {
	const [hasFailed, setHasFailed] = useState(false);

	if (hasFailed) {
		return (
			<Link2
				data-testid="favicon-fallback-icon"
				className="size-6 shrink-0 rounded-sm p-1 text-muted-foreground"
			/>
		);
	}

	return (
		<img
			src={`https://www.google.com/s2/favicons?sz=64&domain=${hostname}`}
			alt={`${hostname} favicon`}
			className="size-6 shrink-0 rounded-sm"
			onError={() => setHasFailed(true)}
		/>
	);
}

export function ResourceLinkCard({
	resourceLink,
	onRemove,
	isRemoving,
}: ResourceLinkCardProps) {
	const { t } = useTranslation();
	const hostname = new URL(resourceLink.url).hostname;

	return (
		<div className="group relative">
			<a
				href={resourceLink.url}
				target="_blank"
				rel="noopener noreferrer"
				className="flex items-center gap-3 p-3 rounded-lg border border-border bg-card hover:border-foreground/30 transition-colors"
			>
				<FaviconImage hostname={hostname} />
				<div className="min-w-0 flex-1">
					<p className="text-sm font-medium truncate">{resourceLink.title}</p>
					<p className="text-xs text-muted-foreground truncate">{hostname}</p>
				</div>
			</a>
			<Button
				variant="ghost"
				size="icon-xs"
				className="absolute top-1.5 right-1.5 bg-black/60 text-white backdrop-blur-sm hover:bg-black/80 hover:text-white opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-within:opacity-100 [@media(hover:none)]:opacity-100"
				onClick={onRemove}
				disabled={isRemoving}
				aria-label={t("relatedItems.removeLink", { title: resourceLink.title })}
			>
				<X className="size-3" />
			</Button>
		</div>
	);
}
