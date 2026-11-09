import type ShiftApiTypes from "@/features/shift/api/shift.api.type";

type ShiftPayload = ShiftApiTypes["create"]["payload"];

export type ShiftForm = Omit<ShiftPayload, "token" | "jobId" | "shifts"> & {
	shifts: (Omit<
		ShiftPayload["shifts"][0],
		"startTime" | "endTime" | "workDuration"
	> & {
		startTime: Date;
		endTime: Date;
		/**
		 * Minutes, because that is what an employer types; the submit turns it
		 * into the interval the endpoint wants. Undefined means the worker is
		 * there for the whole shift.
		 */
		workDurationMinutes?: number;
	})[];
};

/** Per-shift messages, keyed by the shift's index in the form. */
export type ShiftFormErrors = {
	workDuration?: Record<number, string>;
};
