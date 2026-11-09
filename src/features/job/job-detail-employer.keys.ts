import { queryClient } from "@/features/query/query-client";
import type { JobDetailEmployerType } from "./types/job-detail-employer.type";

/**
 * Cache key for one job as its employer edits it.
 *
 * A root of its own rather than under `employerJobKeys`: those are lists, and
 * everything that patches or re-reads "all employer jobs" would otherwise be
 * handed this object too.
 */
export const employerJobDetailKeys = {
	all: ["employer-job-detail"] as const,
	detail: (jobId: string) => ["employer-job-detail", jobId] as const,
};

/** Changes the job in hand after a save, with what the server answered. */
export function updateEmployerJobDetail(
	jobId: string,
	update: (job: JobDetailEmployerType) => JobDetailEmployerType,
) {
	queryClient.setQueryData<JobDetailEmployerType>(
		employerJobDetailKeys.detail(jobId),
		(job) => (job ? update(job) : job),
	);
}
