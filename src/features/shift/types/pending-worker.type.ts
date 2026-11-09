import z from "zod";
import { ShiftUserExitTypes } from "@/common/types/entity.type";
import { JobSchema } from "@/entities/job.entity";
import { ShiftSchema } from "@/entities/shift.entity";
import { ShiftUserSchema } from "@/entities/shift_user.entity";
import { UserSchema } from "@/entities/user.entity";

export const pendingWorkerSchema = UserSchema.pick({
	id: true,
	name: true,
}).extend({
	// UserSchema types image as a plain string, but this endpoint sends null for
	// a worker with no avatar — parseData would throw on them in development.
	image: UserSchema.shape.image.nullable(),

	/**
	 * How this worker left, and when. Present on both sides of `?hidden=`: always
	 * set on the hidden list, always null on the default one — that list is
	 * defined as workers with no exit. See `docs/hidden-workers.md`.
	 *
	 * Render from `exit`, never from which side was fetched.
	 */
	exit: z.enum(ShiftUserExitTypes).nullish(),
	/** Whichever of the three timestamps below applies. At most one is ever set. */
	exitAt: z.string().nullish(),
	leftAt: z.string().nullish(),
	deniedAt: z.string().nullish(),
	kickAt: z.string().nullish(),
});

/** One shift, with everyone currently waiting on a decision for it. */
export const pendingShiftSchema = ShiftSchema.pick({
	startTime: true,
	endTime: true,
}).extend({
	...ShiftUserSchema.pick({ shiftId: true }).shape,
	...JobSchema.pick({ title: true }).shape,
	jobId: z.string(),
	workers: z.array(pendingWorkerSchema),
	hasMultiplePlaces: z.boolean().nullish(),
	place: z
		.object({
			id: z.string(),
			name: z.string().nullish(),
			address: z.string().nullish(),
		})
		.nullish(),
});

export const pendingWorkerJobSchema = z.object({
	jobStatus: z.string(),
	shifts: z.array(pendingShiftSchema),
});

/** The endpoint's envelope — `job` is the list of jobs, not a single one. */
export const pendingWorkerListSchema = z.object({
	job: z.array(pendingWorkerJobSchema),
});

export type PendingWorkerType = z.infer<typeof pendingWorkerSchema>;
export type PendingShiftType = z.infer<typeof pendingShiftSchema>;
export type PendingWorkerJobType = z.infer<typeof pendingWorkerJobSchema>;
