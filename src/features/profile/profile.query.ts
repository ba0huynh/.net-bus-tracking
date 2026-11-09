import { useQuery } from "@tanstack/react-query";
import env from "@/../env";
import { useAuth } from "@/features/auth/hooks/auth.context";
import api from "@/utils/api";
import { profileKeys } from "./profile.keys";
import { ProfileSchema, type ProfileType } from "./profile.type";

/**
 * One user's profile, by username — theirs as the signed-in user sees it, so
 * it carries whether they follow, mute or block them.
 *
 * Waits for the stored session to be read: asked before that, the answer
 * would be the signed-out view of the profile.
 */
export function useProfile(username: string | undefined) {
	const {
		state: { auth, isLoading: isPendingAuth },
	} = useAuth();
	const token = auth?.session.token;
	return useQuery({
		queryKey: profileKeys.user(username ?? ""),
		queryFn: async (): Promise<ProfileType> => {
			const res = await api.fetchJson<Omit<ProfileType, "username">>(
				`${env.API_URL}/users/username/${username}`,
				{ method: "GET", token },
			);
			return { ...res, username: username! };
		},
		enabled: !!username && !isPendingAuth,
	});
}

const HISTORY_PATH = {
	post: "past-jobs-post",
	work: "past-jobs-work",
} as const;

/** The jobs a user has posted — read only when their history is opened. */
export function usePostedJobs(userId: string | undefined) {
	return useQuery({
		queryKey: profileKeys.history(userId ?? "", "post"),
		queryFn: async () =>
			ProfileSchema.shape.jobsPosted.unwrap().parse(
				await api.fetchJson(
					`${env.API_URL}/users/${userId}/${HISTORY_PATH.post}`,
					{
						method: "GET",
					},
				),
			),
		enabled: !!userId,
	});
}

/** The jobs a user has worked — read only when their history is opened. */
export function useWorkedJobs(userId: string | undefined) {
	return useQuery({
		queryKey: profileKeys.history(userId ?? "", "work"),
		queryFn: async () =>
			ProfileSchema.shape.jobsWorked.unwrap().parse(
				await api.fetchJson(
					`${env.API_URL}/users/${userId}/${HISTORY_PATH.work}`,
					{
						method: "GET",
					},
				),
			),
		enabled: !!userId,
	});
}
