import * as z from "zod";
import { JobSchema } from "@/entities/job.entity";
import { UserSchema } from "@/entities/user.entity";

export const ProfileSchema = UserSchema.pick({
	id: true,
	name: true,
	deletedAt: true,
	allowDirectMessages: true,
	allowCalls: true,
	image: true,
	idVerificationStatus: true,
	username: true,
}).extend({
	isFollowing: z.boolean(),
	isMuted: z.boolean(),
	isBlocked: z.boolean(),
	rating: z.number().nullable(),
	jobsPosted: z
		.array(JobSchema.pick({ id: true, title: true, description: true }))
		.optional(),
	jobsWorked: z
		.array(
			JobSchema.pick({ id: true, title: true, description: true }).extend({
				lastShift: z.string(),
				shiftsWorked: z.number().min(1),
			}),
		)
		.optional(),
});

export type ProfileType = z.infer<typeof ProfileSchema>;
