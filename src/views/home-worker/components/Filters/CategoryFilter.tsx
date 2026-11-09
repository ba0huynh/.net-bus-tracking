import { Tag } from "lucide-react-native";
import React from "react";
import { useTranslation } from "react-i18next";
import CategorySelectModal from "../../../../components/modals/category-select-modal";
import { useJobSearchStore } from "../../../../features/job-search/search-job.store";
import { FilterButton } from "./FilterButton";

const CategoryFilter = () => {
	const { t } = useTranslation();
	const [isOpen, setIsOpen] = React.useState(false);
	const filterCategories = useJobSearchStore(
		(state) => state.filters.categories,
	);
	const onChange = useJobSearchStore((state) => state.onChange);

	return (
		<>
			<FilterButton
				label={t("filters.category")}
				isOpen={isOpen}
				isFilterActive={filterCategories.length > 0}
				onToggle={() => setIsOpen(true)}
				icon={Tag}
			/>
			<CategorySelectModal
				value={filterCategories.map((c) => c.id)}
				onSave={(categories) => onChange({ categories })}
				visible={isOpen}
				onVisibleChange={(change) => setIsOpen(change)}
			/>
		</>
	);
};

export default CategoryFilter;
