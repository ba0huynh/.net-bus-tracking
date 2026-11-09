import * as z from "zod";

export const UserRelationshipSchema = z.object({
	sourceUserId: z.string(),
	targetUserId: z.string(),
	isFollowing: z.boolean(),
	isMuted: z.boolean(),
	isBlocked: z.boolean(),
});
