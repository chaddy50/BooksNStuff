import { useTranslation } from "react-i18next";

interface NoMatchesNoteProps {
	query: string;
}

export function NoMatchesNote({ query }: NoMatchesNoteProps) {
	const { t } = useTranslation();

	return (
		<div className="flex min-h-24 flex-col items-center justify-center gap-1 rounded-md bg-accent px-4 py-5 text-center">
			<div className="text-sm font-semibold text-foreground">
				{t("quickSwitcher.noMatchesTitle")}
			</div>
			<div className="text-sm text-muted-foreground">
				{t("quickSwitcher.noMatchesFor", { query })}
			</div>
		</div>
	);
}
