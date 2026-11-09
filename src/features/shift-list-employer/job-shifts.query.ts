import {
	keepPreviousData,
	useInfiniteQuery,
	useQuery,
} from "@tanstack/react-query";
import { useAuth } from "@/features/auth/hooks/auth.context";
import JobApi from "@/features/job/api/job.api";
import { queryClient } from "@/features/query/query-client";
import type { ShiftStatusType } from "./shift-list-employer.type";

/** What narrows a job's shift list — every value comes from the filter sheet. */
export type JobShiftFilters = {
	shiftStatus: ShiftStatusType[];
	/** Only shifts with someone waiting on a decision. */
	jobPlaceId?: string[];
	pendingOnly: boolean;
	startTime: string | null;
	endTime: string | null;
};

/**
 * Cache keys for one job's shifts, as its employer sees them. `job(jobId)` is
 * the prefix of everything about that job, so one invalidation re-reads
 * whichever filtered lists are cached, and the pending mark with them.
 */
export const jobShiftKeys = {
	all: ["employer-job-shifts"] as const,
	job: (jobId: string) => ["employer-job-shifts", jobId] as const,
	list: (jobId: string, filters: JobShiftFilters) =>
		["employer-job-shifts", jobId, "list", filters] as const,
	hasPendingWorker: (jobId: string) =>
		["employer-job-shifts", jobId, "has-pending-worker"] as const,
};

/** A shift on this job was added, changed, finished or called off. */
export function refreshJobShifts(jobId: string) {
	return queryClient.invalidateQueries({ queryKey: jobShiftKeys.job(jobId) });
}

/**
 * A job's shifts grouped by date, for one set of filters. The previous list
 * stays on screen while a new filter loads, rather than blanking to a spinner
 * on every change.
 */
export function useJobShiftList(jobId: string, filters: JobShiftFilters) {
	const { token } = useAuth();
	return useInfiniteQuery({
		queryKey: jobShiftKeys.list(jobId, filters),
		queryFn: ({ pageParam }) => {
			if (!token) throw new Error("Missing auth token for employer shifts");
			return JobApi.getShiftListFormatedForEmployer({
				jobId,
				token,
				shiftStatus: filters.shiftStatus,
				workerStatus: filters.pendingOnly ? "pending" : undefined,
				startTime: filters.startTime ?? undefined,
				endTime: filters.endTime ?? undefined,
				jobPlaceId: filters.jobPlaceId?.length ? filters.jobPlaceId : undefined,
				limit: 20,
				offset: pageParam,
			});
		},
		initialPageParam: 0,
		getNextPageParam: (lastPage) =>
			lastPage.hasMore ? (lastPage.nextOffset ?? undefined) : undefined,
		enabled: !!token && !!jobId,
		placeholderData: keepPreviousData,
		refetchOnMount: "always",
	});
}

/** Whether anyone is waiting on a decision on any of the job's shifts. */
export function useJobHasPendingShiftWorker(jobId: string) {
	const { token } = useAuth();
	return useQuery({
		queryKey: jobShiftKeys.hasPendingWorker(jobId),
		queryFn: () => {
			if (!token) throw new Error("Missing auth token for pending shifts");
			return JobApi.getCheckHasPendingShiftWorker(token, jobId);
		},
		refetchOnMount: "always",
		enabled: !!token && !!jobId,
	});
}
