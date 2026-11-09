import { CalendarDays } from "lucide-react-native";
import React from "react";
import { useTranslation } from "react-i18next";
import { useJobSearchStore } from "@/features/job-search/search-job.store";
import ShiftFilterModal from "../../../../features/job-search/modals/ShiftFilter";
import { FilterButton } from "./FilterButton";

const ShiftFilter = () => {
	const { t } = useTranslation();
	const [isOpen, setIsOpen] = React.useState(false);
	const filterShifts = useJobSearchStore((state) => state.filters.shifts);
	const onChange = useJobSearchStore((state) => state.onChange);

	return (
		<>
			<FilterButton
				label={t("filters.shift")}
				isOpen={isOpen}
				isFilterActive={filterShifts.length > 0}
				onToggle={() => setIsOpen(true)}
				icon={CalendarDays}
			/>
			<ShiftFilterModal
				initialShifts={filterShifts}
				onShiftsSelect={(shifts) => onChange({ shifts })}
				visible={isOpen}
				onVisibleChange={(change) => setIsOpen(change)}
			/>
		</>
	);
};

export default ShiftFilter;
