import z from "zod";
import { ShiftUserExitTypes } from "@/common/types/entity.type";
import { JobUserSchema } from "@/entities/job_user.entity";
import { ShiftUserSchema } from "@/entities/shift_user.entity";
import { UserSchema } from "@/entities/user.entity";

/**
 * One worker on one shift. `status` is their state on this shift; `jobStatus`
 * is their state on the parent job — two independent approvals, and null
 * jobStatus means there is no job_user row at all, which the endpoint returns
 * rather than hiding. See `docs/shift-workers.md` §4.
 */
export const shiftRosterWorkerSchema = UserSchema.pick({
	id: true,
	name: true,
	username: true,
	image: true,
}).extend({
	...ShiftUserSchema.pick({ status: true, slotId: true }).shape,
	jobStatus: JobUserSchema.shape.status,
	/**
	 * Set when the worker is off the shift, and then it is the whole story:
	 * `status` on an exited row is the state they would return to, not where
	 * they are. Read this first and let it win.
	 *
	 * This is the only endpoint that shows exited workers at all.
	 */
	exit: z.enum(ShiftUserExitTypes).nullable(),
});

/**
 * Every worker on the shift, ignoring both the status filter and the limit —
 * so a filtered call still has the numbers for every tab.
 */
export const shiftRosterCountsSchema = z.object({
	pending: z.number(),
	approved: z.number(),
	confirmed: z.number(),
	// One key per tab. Statuses match workers still on the shift and exits match
	// those who are off, so no row is in two tabs and the six add up to `total`.
	left: z.number(),
	denied: z.number(),
	kicked: z.number(),
	total: z.number(),
});

export const shiftRosterSchema = z.object({
	shiftId: z.string(),
	/** The parent job, which the worker-profile call needs. */
	jobId: z.string(),
	workers: z.array(shiftRosterWorkerSchema),
	counts: shiftRosterCountsSchema,
});

export type ShiftRosterWorkerType = z.infer<typeof shiftRosterWorkerSchema>;
export type ShiftRosterCountsType = z.infer<typeof shiftRosterCountsSchema>;
export type ShiftRosterType = z.infer<typeof shiftRosterSchema>;
