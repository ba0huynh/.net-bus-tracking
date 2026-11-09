import { queryClient } from "@/features/query/query-client";
import type { JobItemEmployerType } from "./types/job-list-employer.type";

/**
 * Cache keys for the jobs an employer has posted — one list per organization,
 * `null` for the personal ones. The list is scoped server-side, so another
 * organization's list is a different answer, not a stale one.
 *
 * Apart from the hook in `employer-jobs.query`, which needs the session: init
 * hands over the list it already read, and other screens change it, from
 * outside React.
 */
export const employerJobKeys = {
	all: ["employer-jobs"] as const,
	list: (organizationId: string | null) =>
		["employer-jobs", "list", organizationId] as const,
	/** The bin: deleted jobs not yet purged. */
	deleted: (organizationId: string | null) =>
		["employer-jobs", "deleted", organizationId] as const,
};

/**
 * Puts a list already read into the cache — employer init returns the jobs
 * with everything else, so the home screen opens without asking again.
 */
export function seedEmployerJobs(
	organizationId: string | null,
	jobs: JobItemEmployerType[],
) {
	queryClient.setQueryData<JobItemEmployerType[]>(
		employerJobKeys.list(organizationId),
		jobs,
	);
}

/** A job was posted or changed elsewhere: re-read the lists. */
export function refreshEmployerJobs() {
	return queryClient.invalidateQueries({ queryKey: employerJobKeys.all });
}

/** Changes every cached list in place, for what is already known. */
function updateEmployerJobs(
	update: (jobs: JobItemEmployerType[]) => JobItemEmployerType[],
) {
	queryClient.setQueriesData<JobItemEmployerType[]>(
		{ queryKey: employerJobKeys.all },
		(jobs) => (jobs ? update(jobs) : jobs),
	);
}

/**
 * Drops a deleted job from whichever list holds it, and has the bin read again:
 * it is in there now, and what the bin knows (its purge date) is the server's.
 */
export function removeEmployerJob(jobId: string) {
	updateEmployerJobs((jobs) => jobs.filter((job) => job.id !== jobId));
	queryClient.invalidateQueries({ queryKey: ["employer-jobs", "deleted"] });
}

/**
 * A job was brought back from the bin: it leaves the bin's lists at once, and
 * the live lists are read again to have it in them.
 */
export function markEmployerJobRestored(jobId: string) {
	queryClient.setQueriesData<JobItemEmployerType[]>(
		{ queryKey: ["employer-jobs", "deleted"] },
		(jobs) => (jobs ? jobs.filter((job) => job.id !== jobId) : jobs),
	);
	queryClient.invalidateQueries({ queryKey: ["employer-jobs", "list"] });
}

/** Jobs were deleted for good: they leave the bin's lists, the server's answer is read again. */
export function markEmployerJobsPurged(jobIds: string[] | "all") {
	queryClient.setQueriesData<JobItemEmployerType[]>(
		{ queryKey: ["employer-jobs", "deleted"] },
		(jobs) =>
			jobs
				? jobIds === "all"
					? []
					: jobs.filter((job) => !jobIds.includes(job.id))
				: jobs,
	);
	queryClient.invalidateQueries({ queryKey: ["employer-jobs", "deleted"] });
}

/** Changes one job's card — its pending mark, say — without a re-read. */
export function patchEmployerJob(
	jobId: string,
	patch: Partial<JobItemEmployerType>,
) {
	updateEmployerJobs((jobs) =>
		jobs.map((job) => (job.id === jobId ? { ...job, ...patch } : job)),
	);
}
