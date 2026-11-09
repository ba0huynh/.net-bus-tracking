import { CalendarSync } from "lucide-react-native";
import React from "react";
import { useTranslation } from "react-i18next";
import ScheduleFilterModal from "../../../../features/job-search/modals/ScheduleFilter";
import { useJobSearchStore } from "../../../../features/job-search/search-job.store";
import { FilterButton } from "./FilterButton";

const ScheduleFilter = () => {
	const { t } = useTranslation();
	const [isOpen, setIsOpen] = React.useState(false);
	const filterSchedule = useJobSearchStore((state) => state.filters.schedule);
	const onChange = useJobSearchStore((state) => state.onChange);

	return (
		<>
			<FilterButton
				label={t("filters.schedule")}
				isOpen={isOpen}
				isFilterActive={filterSchedule}
				onToggle={() => setIsOpen(true)}
				icon={CalendarSync}
			/>
			<ScheduleFilterModal
				initialSchedule={filterSchedule}
				onScheduleSelect={(schedule) => onChange({ schedule })}
				visible={isOpen}
				onVisibleChange={(change) => setIsOpen(change)}
			/>
		</>
	);
};

export default ScheduleFilter;
