import {
	createCreator,
	deleteCreator,
	getCreatorsWithUsage,
	mergeCreators,
	renameCreator,
} from "#/features/screens/creatorDetails/creatorDetails";
import { TaxonomySection } from "./taxonomy/TaxonomySection";
import type { TaxonomySectionConfig } from "./taxonomy/types";

const CREATORS_CONFIG: TaxonomySectionConfig = {
	i18nPrefix: "settings.creators",
	listQueryKey: ["creatorsWithUsage"],
	// "creators" feeds the filter-and-sort forms' creator list; "views" may
	// have been rewritten.
	dependentQueryKeys: [["creators"], ["views"]],
	listEntries: () => getCreatorsWithUsage(),
	createEntry: (name) => createCreator({ data: { name } }),
	renameEntry: (entryId, name) =>
		renameCreator({ data: { creatorId: entryId, name } }),
	deleteEntry: async (entryId) => {
		await deleteCreator({ data: { creatorId: entryId } });
	},
	mergeEntries: async (sourceId, targetId) => {
		await mergeCreators({
			data: { sourceCreatorId: sourceId, targetCreatorId: targetId },
		});
	},
};

export function CreatorsSection() {
	return <TaxonomySection config={CREATORS_CONFIG} />;
}
