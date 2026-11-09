import z from "zod";
import { ShiftUserExitTypes } from "@/common/types/entity.type";
import { JobSchema } from "@/entities/job.entity";
import { UserSchema } from "@/entities/user.entity";

/**
 * One applicant waiting on a decision for a job. `displayUsername` is not in
 * this payload — `name` is the label to show. See
 * `docs/pending-workers-employer.md`.
 */
export const pendingApplicantSchema = UserSchema.pick({
	id: true,
	name: true,
	username: true,
	image: true,
}).extend({
	/** Non-null when the worker was invited rather than applying cold. */
	invitedByUserId: z.string().nullable(),

	/**
	 * How this worker left the job, and when. Set on the `?hidden=true` side,
	 * null on the default list by definition. See `docs/hidden-workers.md`.
	 */
	exit: z.enum(ShiftUserExitTypes).nullish(),
	exitAt: z.string().nullish(),
	leftAt: z.string().nullish(),
	deniedAt: z.string().nullish(),
	kickAt: z.string().nullish(),
});

/** A job never appears without at least one applicant. */
export const pendingApplicantJobSchema = JobSchema.pick({ title: true }).extend(
	{
		jobId: z.string(),
		workers: z.array(pendingApplicantSchema),
	},
);

/**
 * `total` is counted independently of `limit`, so it can exceed the applicants
 * actually in `jobs` — that is how the caller knows the list was truncated.
 */
export const pendingApplicantListSchema = z.object({
	jobs: z.array(pendingApplicantJobSchema),
	total: z.number(),
});

export type PendingApplicantType = z.infer<typeof pendingApplicantSchema>;
export type PendingApplicantJobType = z.infer<typeof pendingApplicantJobSchema>;
export type PendingApplicantListType = z.infer<
	typeof pendingApplicantListSchema
>;
