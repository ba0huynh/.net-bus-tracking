import { queryClient } from "@/features/query/query-client";
import type { ProfileType } from "./profile.type";

/**
 * Cache keys for user profiles — one entry per username, the way a profile is
 * reached.
 *
 * Apart from the hooks in `profile.query`, which need the session: a follow,
 * a block or a report changes a profile from a service, outside React.
 */
export const profileKeys = {
	all: ["profile"] as const,
	users: ["profile", "user"] as const,
	user: (username: string) => ["profile", "user", username] as const,
	history: (userId: string, type: "post" | "work") =>
		["profile", "history", userId, type] as const,
};

/**
 * Changes every cached profile that matches, in place — for what is already
 * known without asking the server: a toggle just flipped, a follow just made.
 *
 * By a test rather than a username because callers know different things:
 * some hold the username, some only the user's id.
 */
export function patchProfiles(
	matches: (profile: ProfileType) => boolean,
	patch: (profile: ProfileType) => Partial<ProfileType>,
) {
	queryClient.setQueriesData<ProfileType>(
		{ queryKey: profileKeys.users },
		(profile) =>
			profile && matches(profile) ? { ...profile, ...patch(profile) } : profile,
	);
}

/** A profile already read, found by the user's id; undefined when none is. */
export function findCachedProfile(userId: string) {
	return queryClient
		.getQueriesData<ProfileType>({ queryKey: profileKeys.users })
		.map(([, profile]) => profile)
		.find((profile) => profile?.id === userId);
}
