import type { InfiniteData } from "@tanstack/react-query";
import { queryClient } from "@/features/query/query-client";
import type {
	JobDetailWorkerType,
	PaginatedWorkerShiftsType,
	WorkerShiftType,
} from "./types/job-detail-worker.type";

/**
 * Cache keys for a job as a worker sees it — its details, the worker's own
 * standing on it, and its shifts.
 */
export const workerJobKeys = {
	all: ["worker-job"] as const,
	detail: (jobId: string) => ["worker-job", jobId] as const,
	allShifts: (jobId: string) => ["worker-job-shifts", jobId] as const,
	shifts: (jobId: string, placeKeys?: string[], filterSerialized?: string) =>
		[
			"worker-job-shifts",
			jobId,
			placeKeys && placeKeys.length > 0
				? placeKeys.slice().sort().join(",")
				: "all",
			filterSerialized ?? "",
		] as const,
};

/** The job as last read; undefined when it has not been, null when it is gone. */
export function getWorkerJob(jobId: string) {
	return queryClient.getQueryData<JobDetailWorkerType | null>(
		workerJobKeys.detail(jobId),
	);
}

/**
 * Changes one job in place, for what is already known without asking the
 * server. Does nothing before that job has been read.
 */
export function updateWorkerJob(
	jobId: string,
	update: (job: JobDetailWorkerType) => JobDetailWorkerType,
) {
	queryClient.setQueryData<JobDetailWorkerType | null>(
		workerJobKeys.detail(jobId),
		(job) => (job ? update(job) : job),
	);
}

/** The same across every job in the cache — an employer's flags, say. */
export function updateWorkerJobs(
	update: (job: JobDetailWorkerType) => JobDetailWorkerType,
) {
	queryClient.setQueriesData<JobDetailWorkerType | null>(
		{ queryKey: workerJobKeys.all },
		(job) => (job ? update(job) : job),
	);
}

/** Updates one shift across every active place/filter page for a worker job. */
export function updateWorkerJobShift(
	jobId: string,
	shiftId: string,
	update: (shift: WorkerShiftType) => WorkerShiftType,
) {
	queryClient.setQueriesData<InfiniteData<PaginatedWorkerShiftsType>>(
		{ queryKey: workerJobKeys.allShifts(jobId) },
		(data) =>
			data
				? {
						...data,
						pages: data.pages.map((page) => ({
							...page,
							shifts: page.shifts.map((shift) =>
								shift.id === shiftId ? update(shift) : shift,
							),
						})),
					}
				: data,
	);
}

/** Re-reads one job and its shifts; resolves once the re-read is done. */
export function refreshWorkerJob(jobId: string) {
	return Promise.all([
		queryClient.invalidateQueries({
			queryKey: workerJobKeys.detail(jobId),
		}),
		queryClient.invalidateQueries({
			queryKey: workerJobKeys.allShifts(jobId),
		}),
	]);
}

/** Re-reads shifts of a job. */
export function refreshWorkerJobShifts(jobId: string) {
	return queryClient.invalidateQueries({
		queryKey: workerJobKeys.allShifts(jobId),
	});
}
