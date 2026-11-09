import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/hooks/auth.context";
import JobApi from "./api/job.api";

/**
 * Cache keys for the employer's dossier on a worker. One entry per worker on
 * each job: the application, the form answers and the custom fields in it are
 * the job's own.
 */
export const workerProfileEmployerKeys = {
	all: ["worker-profile-employer"] as const,
	/**
	 * One entry per worker on each job, and per shift they were opened from: the
	 * shift's own section is part of the answer.
	 */
	detail: (jobId: string, workerId: string, shiftId?: string) =>
		["worker-profile-employer", jobId, workerId, shiftId ?? null] as const,
};

/**
 * One worker as the employer of a job sees them.
 *
 * The endpoint answers 403 for someone else's job and 404 for a worker who is
 * not on it. Both come back as an error body rather than a profile, so they
 * end up as the query's error instead of on screen as half-rendered data.
 *
 * Never taken as fresh: the application is decided on other screens too — the
 * worker list, the pending pages — which do not know about this cache. So
 * every time the screen opens it is read again, with the last answer shown
 * meanwhile.
 */
export function useWorkerProfileEmployer(
	jobId: string,
	workerId: string,
	shiftId?: string,
) {
	const { token } = useAuth();
	return useQuery({
		queryKey: workerProfileEmployerKeys.detail(jobId, workerId, shiftId),
		queryFn: async () => {
			const res = await JobApi.getWorkerProfile({
				token: token!,
				jobId,
				workerId,
				shiftId,
			});
			// parseData does not throw in a release build, so production has to
			// check for itself that this is a profile and not an error body.
			if (!res?.worker) throw new Error("worker profile unavailable");
			return res;
		},
		enabled: !!token && !!jobId && !!workerId,
		staleTime: 0,
	});
}
