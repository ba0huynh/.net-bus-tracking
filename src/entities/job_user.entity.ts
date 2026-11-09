import * as z from "zod";
import { JobUserStatusTypes } from "@/common/types/entity.type";

export const JobUserSchema = z.object({
	userId: z.string(),
	jobId: z.string(),
	status: z.enum(JobUserStatusTypes).nullable(),
	invitedByUserId: z.string().nullable(),
	isMuted: z.boolean(),
	consentedToIdVisibility: z.boolean(),
	/** The worker dismissed this job from their own search feed. */
	hiddenAt: z.string().nullable(),
	/**
	 * When and how the worker came off the job — same three columns, same rules,
	 * as the shift side. All null means they are on it.
	 */
	leftAt: z.string().nullable(),
	deniedAt: z.string().nullable(),
	kickAt: z.string().nullable(),
});
