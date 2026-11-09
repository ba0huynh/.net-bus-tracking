import z from "zod";
import { User as UserSchema } from "@/common/schemas/user.schema";
import { OrganizationUserStatusEnum } from "@/constants/DatabaseEnum";

/**
 * One organization from `GET /employer/organizations` — the ones you own and
 * the ones you are in, invitations included. See `docs/organizations.md`.
 */
export const organizationSchema = z.object({
	id: z.string(),
	name: z.string(),
	/**
	 * `null` when you are the owner — an owner has no member row at all. So
	 * "am I in this" is `isOwner || status === "joined"`, never `status` alone.
	 */
	status: z.enum(OrganizationUserStatusEnum).nullable(),
	isOwner: z.boolean(),
	ownerId: z.string().optional(),
});

/** The member list. **The owner is not in it** — they have no member row. */
export const organizationMemberSchema = UserSchema.extend({
	status: z.enum(OrganizationUserStatusEnum).nullable(),
});

/**
 * One invitation waiting on the signed-in user, from
 * `GET /employer/organizations/invitations`.
 *
 * Only the ones still open: an invitation already declined keeps its `pending`
 * status on the server but is stamped, and never comes back here.
 *
 * `organizationId` rather than `id` — the row is a membership, and the id that
 * matters is the organization's, which is what accept and decline take.
 */
export const organizationInvitationSchema = z.object({
	organizationId: z.string(),
	name: z.string(),
	ownerId: z.string(),
	/** Who is asking. Most of the decision, so it is never hidden. */
	ownerName: z.string(),
	ownerImage: z.string().nullable(),
	/**
	 * When it was turned down. Null on the waiting side by definition, so it is
	 * what tells the two lists apart on a row taken out of context.
	 */
	declineAt: z.string().nullish(),
});

/** Who was *actually* invited — already-invited or joined users are skipped. */
export const inviteResultSchema = z.object({
	invited: z.array(z.string()),
});

/**
 * Who was actually removed, and the jobs that changed hands because of it: a
 * departing member's jobs in this organization transfer to the owner, in the
 * same transaction.
 */
export const removeResultSchema = z.object({
	removed: z.array(z.string()),
	transferredJobs: z.array(
		z.object({ id: z.string(), title: z.string().nullable() }),
	),
});

export type OrganizationType = z.infer<typeof organizationSchema>;
export type OrganizationInvitationType = z.infer<
	typeof organizationInvitationSchema
>;
export type OrganizationMemberType = z.infer<typeof organizationMemberSchema>;
export type TransferredJobType = z.infer<
	typeof removeResultSchema
>["transferredJobs"][number];
