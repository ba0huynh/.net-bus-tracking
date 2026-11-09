import type { ShiftType } from "@/entities/shift.entity";

export interface RecurrenceConfig {
	interval: number;
	period: "day" | "week" | "month";
	occurrences?: number;
	endTime?: Date;
	daysOfWeekOption?: {
		daysOfWeek: DaysOfWeekEnum[];
		shiftDaysOfWeek: DaysOfWeekEnum;
	};
}

export enum RecurrenceEditEnum {
	Single = "single",
	Future = "future",
	All = "all",
}

export enum DaysOfWeekEnum {
	Monday = "monday",
	Tuesday = "tuesday",
	Wednesday = "wednesday",
	Thursday = "thursday",
	Friday = "friday",
	Saturday = "saturday",
	Sunday = "sunday",
}

export type EditableShiftFields = Omit<ShiftType, "id" | "recurrenceId">;

import type { ShiftWorkerType } from "@/features/shift-detail-employer/shift-detail-employer.type";

export type ShiftWorker = ShiftWorkerType;
