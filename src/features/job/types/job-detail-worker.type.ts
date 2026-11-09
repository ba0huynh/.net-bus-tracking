import * as z from "zod";
import { ShiftUserExitTypes } from "@/common/types/entity.type";
import { JobSchema } from "@/entities/job.entity";
import { JobUserSchema } from "@/entities/job_user.entity";
import { PlaceSchema } from "@/entities/place.entity";
import { ShiftSchema } from "@/entities/shift.entity";
import { ShiftUserSchema } from "@/entities/shift_user.entity";
import { UserSchema } from "@/entities/user.entity";
import { UserRelationshipSchema } from "@/entities/user_relationship.entity";

/**
 * How the viewer came to be off a job or one of its shifts.
 *
 * `exit` and `exitAt` are what screens render: at most one of the three
 * timestamps is ever set, so `exit` already says which one, and the raw
 * columns are only here for a screen that wants a specific date.
 *
 * All five null means they are on it — or were never on it. Which of the two
 * comes from `status`, not from these. See `docs/job-detail-exit-visibility.md`.
 */
const ExitShape = {
	exit: z.enum(ShiftUserExitTypes).nullish(),
	exitAt: z.string().nullish(),
	leftAt: z.string().nullish(),
	deniedAt: z.string().nullish(),
	kickAt: z.string().nullish(),
};

export const WorkerJobPlaceSchema = PlaceSchema.pick({
	name: true,
	location: true,
	address: true,
}).extend({ id: z.string().optional(), placeId: z.string().optional() });

export const WorkerShiftSchema = ShiftSchema.pick({
	id: true,
	startTime: true,
	endTime: true,
	lockTime: true,
	paymentAmount: true,
	maxPaymentAmount: true,
	numberOfWorkers: true,
	approvalRequired: true,
	isUrgent: true,
	notes: true,
	jobPlaceId: true,
})
	.extend({
		place: WorkerJobPlaceSchema.nullish(),
	})
	.extend({
		// The count comes back from SQL as a string ("0") on the shifts endpoint.
		currentWorkerCount: z.coerce.number(),
		status: ShiftUserSchema.shape.status.nullable(),
		...ExitShape,
	});

export type WorkerShiftType = z.infer<typeof WorkerShiftSchema>;

export const PaginatedWorkerShiftsSchema = z.object({
	shifts: z.array(WorkerShiftSchema),
	total: z.number(),
	hasMore: z.boolean(),
	nextOffset: z.number().nullable(),
});

export type PaginatedWorkerShiftsType = z.infer<
	typeof PaginatedWorkerShiftsSchema
>;

export const WorkerJobDetailSchema = JobSchema.pick({
	id: true,
	title: true,
	approvalRequired: true,
	requiresIdentityVerification: true,
	requiresIdVisibilityConsent: true,
	description: true,
	contactNumber: true,
	allowApplication: true,
}).extend({
	place: z
		.union([WorkerJobPlaceSchema, z.array(WorkerJobPlaceSchema)])
		.nullable()
		.optional(),
	places: z.array(WorkerJobPlaceSchema).optional(),
	images: z.array(z.string()),
	...JobUserSchema.pick({ status: true }).shape,
	...ExitShape,
	/**
	 * The worker dismissed this job from their own search results. Nothing to do
	 * with `exit` — both can be set at once — and invisible to the employer.
	 *
	 * Detail still loads while hidden, and it is the only screen that can undo
	 * it, so this is what the "unhide" banner is gated on. Defaulted rather than
	 * required: a server that has not shipped the field yet means "not hidden",
	 * not a screen that fails to parse.
	 */
	hidden: z.boolean().catch(false),
	/**
	 * The worker's switch for taking this job's new shifts automatically. Only
	 * ever true while they are on the job. Defaulted for the same reason as
	 * `hidden`: a server that has not shipped the field means "off".
	 */
	isAutoApply: z.boolean().catch(false),
	employer: UserSchema.pick({
		id: true,
		idVerificationStatus: true,
		username: true,
		name: true,
		allowDirectMessages: true,
		image: true,
	}).extend({
		...UserRelationshipSchema.pick({
			isBlocked: true,
			isFollowing: true,
			isMuted: true,
		}).shape,
	}),
	shifts: z.array(WorkerShiftSchema),
	shiftsTotal: z.number().optional(),
	hasMoreShifts: z.boolean().optional(),
});

export type JobDetailWorkerType = z.infer<typeof WorkerJobDetailSchema>;
