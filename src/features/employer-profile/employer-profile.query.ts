import { useInfiniteQuery, useQuery } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/hooks/auth.context";
import JobApi from "@/features/job/api/job.api";
import EmployerProfileApi from "./api/employer-profile.api";
import { employerProfileKeys } from "./employer-profile.keys";

/**
 * One employer's profile. Fails for "no such employer" — a 404 is the only
 * failure the endpoint designs for.
 *
 * Waits for the stored session to be read: asked without the token, the
 * answer has null for `relationship` and `myHistory`, and the screen cannot
 * tell that apart from "signed out".
 */
export function useEmployerProfile(userId: string) {
	const {
		state: { auth, isLoading: isPendingAuth },
	} = useAuth();
	const token = auth?.session.token;
	return useQuery({
		queryKey: employerProfileKeys.detail(userId),
		queryFn: async () => {
			const res = await EmployerProfileApi.get({ userId, token });
			if (!res?.employer) throw new Error("employer not found");
			return res;
		},
		enabled: !!userId && !isPendingAuth,
	});
}

/**
 * Paginated list of the viewer's jobs with this employer, fetched on demand
 * when the history sheet opens.
 */
export function useEmployerHistory(userId: string, enabled = true) {
	const {
		state: { auth },
	} = useAuth();
	const token = auth?.session.token;
	return useInfiniteQuery({
		queryKey: employerProfileKeys.history(userId),
		initialPageParam: 1,
		queryFn: async ({ pageParam }) => {
			const res = await EmployerProfileApi.getHistory({
				userId,
				token: token ?? "",
				page: pageParam,
			});
			if (!res) throw new Error("history failed");
			return res;
		},
		getNextPageParam: (lastPage, allPages) =>
			lastPage.hasMore ? allPages.length + 1 : undefined,
		enabled: enabled && !!userId && !!token,
	});
}

/**
 * All public jobs posted by this employer in full worker-feed card format (`JobSearchType[]`).
 */
export function useEmployerPublicJobs(userId: string) {
	const {
		state: { auth, isLoading: isPendingAuth },
	} = useAuth();
	const token = auth?.session.token;
	return useQuery({
		queryKey: employerProfileKeys.jobs(userId),
		queryFn: () =>
			JobApi.search({
				token,
				employerId: userId,
				showAllJobs: true,
				limits: 50,
			}),
		enabled: !!userId && !isPendingAuth,
	});
}
