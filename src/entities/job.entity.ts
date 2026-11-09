import * as z from "zod";
import { VisibilityTypes } from "../common/types/entity.type";

export const JobSchema = z.object({
	id: z.string(),
	createdAt: z.string(),
	title: z.string().nullable(),
	updatedAt: z.string(),
	description: z.string().nullable(),
	placeId: z.string().nullable(),
	userId: z.string(),
	contactNumber: z.string().nullable(),
	approvalRequired: z.boolean(),
	visibility: z.enum(VisibilityTypes),
	requiresIdentityVerification: z.boolean(),
	requiresIdVisibilityConsent: z.boolean(),
	organizationId: z.string().nullable(),
	allowApplication: z.boolean(),
	requiresCheckIn: z.boolean().default(false),
	/**
	 * Moderation state, sent to the job's own employer: `flagged` is held back
	 * from search until an admin reviews it, `hidden` was hidden by an admin.
	 * Optional so an older server still parses; an unknown value reads as absent.
	 */
	moderationStatus: z
		.enum(["ok", "flagged", "hidden"])
		.optional()
		.catch(undefined),
	/** The admin's note on a hidden or flagged job, when there is one. */
	moderationNote: z.string().nullish(),
});

export type JobType = z.infer<typeof JobSchema>;
