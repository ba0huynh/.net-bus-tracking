import { queryClient } from "@/features/query/query-client";
import type { JobWorkerType } from "./job-worker.type";

/**
 * Cache keys for a job's workers, as its employer sees them.
 *
 * One list per job — the endpoint answers with the whole roster, applicants
 * and joined alike, so the screens split it by status themselves.
 *
 * Apart from the hook in `job-workers.query`, which needs the session: the
 * socket handler and the approve/remove action change a roster from outside
 * React.
 */
export const jobWorkerKeys = {
	all: ["job-workers"] as const,
	roster: (jobId: string) => ["job-workers", jobId] as const,
};

/** Re-reads one job's roster, or every roster when no job is given. */
export function refreshJobWorkers(jobId?: string) {
	return queryClient.invalidateQueries({
		queryKey: jobId ? jobWorkerKeys.roster(jobId) : jobWorkerKeys.all,
	});
}

/**
 * Changes a roster in place, for what is already known without asking the
 * server. Does nothing before that roster has been read: there is nothing to
 * patch, and the first read will bring the truth.
 */
export function updateJobWorkers(
	jobId: string,
	update: (workers: JobWorkerType[]) => JobWorkerType[],
) {
	queryClient.setQueryData<JobWorkerType[]>(
		jobWorkerKeys.roster(jobId),
		(workers) => (workers ? update(workers) : workers),
	);
}

/** A roster as last read, or undefined when it has not been. */
export function getJobWorkers(jobId: string) {
	return queryClient.getQueryData<JobWorkerType[]>(jobWorkerKeys.roster(jobId));
}
