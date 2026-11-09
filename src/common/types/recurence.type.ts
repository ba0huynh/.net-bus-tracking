export const DayOfWeekTypes = {
	Monday: "monday",
	Tuesday: "tuesday",
	Wednesday: "wednesday",
	Thursday: "thursday",
	Friday: "friday",
	Saturday: "saturday",
	Sunday: "sunday",
} as const;
export type DayOfWeekType =
	(typeof DayOfWeekTypes)[keyof typeof DayOfWeekTypes];

export const FrequencyTypes = {
	Daily: "daily",
	Weekly: "weekly",
	Monthly: "monthly",
} as const;
export type FrequencyType =
	(typeof FrequencyTypes)[keyof typeof FrequencyTypes];

export const RecurrenceEndTypes = {
	Never: "never",
	Count: "count",
	Until: "until",
} as const;
export type RecurrenceEndType =
	(typeof RecurrenceEndTypes)[keyof typeof RecurrenceEndTypes];

type ReccurenceEnd = {
	type: RecurrenceEndType;
	count: number; // Used if type === 'count' (e.g., stop after 10 occurrences)
	until: Date; // Used if type === 'until' (ISO date string, e.g., "2026-12-31T23:59:59Z")
};

export type RecurrenceRule = {
	frequency: FrequencyType;
	interval: number;
	// e.g., 2 for "every 2 weeks"
	end: ReccurenceEnd;
	// Positional modifiers
	byDay: DayOfWeekType[];
	weekAnchor: DayOfWeekType;
};
