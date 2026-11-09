import { queryClient } from "@/features/query/query-client";
import type { EmployerProfileType } from "./employer-profile.type";

/** Cache keys for an employer's profile as a worker sees it — one per employer. */
export const employerProfileKeys = {
	all: ["employer-profile"] as const,
	detail: (userId: string) => ["employer-profile", userId] as const,
	history: (userId: string) => ["employer-profile", userId, "history"] as const,
	jobs: (userId: string) => ["employer-profile", userId, "jobs"] as const,
};

/** The flags the viewer can set on the employer; `isBlockedBy` is theirs. */
export type EmployerRelationshipFlags = Partial<
	Record<"isFollowing" | "isMuted" | "isBlocked", boolean>
>;

/**
 * Applies relationship flags to the cached profile, for what a follow, mute or
 * block has just made certain. Does nothing when the profile has not been
 * read, or was read signed out — there is no relationship to change then.
 */
export function patchEmployerProfileRelationship(
	userId: string,
	flags: EmployerRelationshipFlags,
) {
	queryClient.setQueryData<EmployerProfileType>(
		employerProfileKeys.detail(userId),
		(profile) =>
			profile?.relationship
				? { ...profile, relationship: { ...profile.relationship, ...flags } }
				: profile,
	);
}
