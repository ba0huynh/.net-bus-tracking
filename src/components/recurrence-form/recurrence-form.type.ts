import type {
	DayOfWeekType,
	RecurrenceRule,
} from "@/common/types/recurence.type";
import type useRecurrenceForm from "./recurrence-form.hook";

type HookReturn = ReturnType<typeof useRecurrenceForm>;
export type RecurrenceFormProps = {
	initialValue?: RecurrenceRule | null;
	defaultRecurrence?: RecurrenceRule;
	isShiftRecurrence?: boolean;
	onExcludeFromRecurrence?: () => void;
	onSave: (rule: RecurrenceRule) => void;
	date: Date;
	onDelete: () => void;
	onBack: () => void;
};

export type RecurrenceFormWeekSelectProps = {
	selectedDays: DayOfWeekType[];
	onChange: (days: DayOfWeekType[]) => void;
};

export type RecurrenceFormEndSelectProps = {
	onChange: HookReturn["handleChangeEnd"];
	end: RecurrenceRule["end"];
};
