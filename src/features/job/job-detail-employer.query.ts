import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/hooks/auth.context";
import JobApi from "./api/job.api";
import { employerJobDetailKeys } from "./job-detail-employer.keys";

/**
 * One job as its employer edits it.
 *
 * Read once each time the edit screen opens, and not again while it is open.
 * The form takes its values when it mounts, so a copy from an earlier visit
 * would start it on stale values, and a re-read landing mid-edit would move
 * the ground under what was typed — hence nothing kept after the screen
 * closes, and no re-read when the app comes back to the front.
 */
export function useEmployerJobDetail(jobId: string | undefined) {
	const { token } = useAuth();
	return useQuery({
		queryKey: employerJobDetailKeys.detail(jobId ?? ""),
		queryFn: () => JobApi.getDetail.employer({ id: jobId!, token: token! }),
		enabled: !!token && !!jobId,
		staleTime: Infinity,
		gcTime: 0,
		refetchOnWindowFocus: false,
		refetchOnReconnect: false,
	});
}
