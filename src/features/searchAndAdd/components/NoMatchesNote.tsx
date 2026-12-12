import { useTranslation } from "react-i18next";

interface NoMatchesNoteProps {
	query: string;
}

export function NoMatchesNote({ query }: NoMatchesNoteProps) {
	const { t } = useTranslation();

	return (
		<div className="py-6 text-center text-sm text-muted-foreground">
			<p>{t("searchAndAdd.noMatchesTitle")}</p>
			<p>{t("searchAndAdd.noMatchesFor", { query })}</p>
		</div>
	);
}
