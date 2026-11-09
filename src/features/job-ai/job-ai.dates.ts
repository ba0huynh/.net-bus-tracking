import type { RecurrenceRule } from "@/common/types/recurence.type";
import type { JobAiRecurrenceRule } from "./job-ai.type";

/**
 * A draft keeps a shift's day and times as plain strings (`YYYY-MM-DD`,
 * `HH:mm`) — what the server sends and what a shift is created from — while the
 * date and time pickers work in `Date`s. These move between the two, always in
 * the device's own time zone, which is the one the employer picked them in.
 */

const pad = (n: number) => String(n).padStart(2, "0");

/** The picker's value for a draft day and time. */
export const toDate = (date: string, time = "00:00") =>
	new Date(`${date}T${time}:00`);

/** The draft's day for a picked date. */
export const dayOf = (d: Date) =>
	`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

/** The draft's time for a picked time. */
export const timeOf = (d: Date) =>
	`${pad(d.getHours())}:${pad(d.getMinutes())}`;

/** The repeat form's rule for a draft's (its `until` as a date, not a string). */
export const toFormRule = (rule: JobAiRecurrenceRule): RecurrenceRule => ({
	...rule,
	end: {
		...rule.end,
		until: rule.end.until ? new Date(rule.end.until) : new Date(),
	},
});

/** A draft's rule for the one the repeat form saved. */
export const fromFormRule = (rule: RecurrenceRule): JobAiRecurrenceRule => ({
	...rule,
	end: {
		...rule.end,
		until:
			rule.end.type === "until" ? new Date(rule.end.until).toISOString() : "",
	},
});
