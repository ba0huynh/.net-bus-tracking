import * as z from "zod";

export const ScheduleSchema = z.object({
	id: z.string(),
	userId: z.string(),
	startTime: z.string(),
	endTime: z.string(),
	recurrenceId: z.string().nullable(),
});

export const SchedulesSchema = z.array(ScheduleSchema);

/**
 * What a write to /schedules did.
 *
 * The server merges overlapping availability, so a write both inserts and
 * deletes: `created` is every row now standing for it (a recurrence yields
 * many), `deletedIds` the rows it folded away. Applying both is what keeps the
 * list in step without the app re-deriving the merge itself.
 */
export const ScheduleMutationSchema = z.object({
	created: SchedulesSchema,
	deletedIds: z.array(z.string()),
});
