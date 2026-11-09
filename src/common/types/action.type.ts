export const RecurrenceActions = {
	Single: "single",
	Future: "future",
	All: "all",
} as const;
export type RecurrenceAction =
	(typeof RecurrenceActions)[keyof typeof RecurrenceActions];

export const Decisions = {
	Accept: "accept",
	Reject: "reject",
} as const;
export type Decision = (typeof Decisions)[keyof typeof Decisions];
