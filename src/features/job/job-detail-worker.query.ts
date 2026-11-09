import {
	keepPreviousData,
	useInfiniteQuery,
	useQuery,
} from "@tanstack/react-query";
import { useAuth } from "@/features/auth/hooks/auth.context";
import {
	transformedFilter,
	useJobSearchStore,
} from "@/features/job-search/search-job.store";
import JobApi from "./api/job.api";
import { workerJobKeys } from "./job-detail-worker.keys";

/**
 * One job as a worker sees it; `null` when it is gone.
 *
 * Keeps cached copy for fast navigation without flash reloading on tab switches.
 * Background re-reads happen on manual refresh or after stale window.
 */
export function useWorkerJob(jobId: string | undefined) {
	const {
		state: { auth, isLoading: isPendingAuth },
	} = useAuth();
	const token = auth?.session.token;
	return useQuery({
		queryKey: workerJobKeys.detail(jobId ?? ""),
		queryFn: () => JobApi.getDetail.worker({ token, id: jobId! }),
		enabled: !!jobId && !isPendingAuth,
		staleTime: 5 * 60 * 1000,
		gcTime: 30 * 60 * 1000,
		refetchOnWindowFocus: false,
	});
}

/**
 * Shifts of a job for workers as a separate paginated API.
 * Supports infinite scroll, place filtering, and keeps cached tab data
 * so switching between place tabs or browser tabs doesn't reload.
 */
export function useWorkerJobShifts({
	jobId,
	jobPlaceId,
	enabled = true,
}: {
	jobId: string | undefined;
	jobPlaceId?: string[];
	enabled?: boolean;
}) {
	const {
		state: { auth, isLoading: isPendingAuth },
	} = useAuth();
	const token = auth?.session.token;
	const filters = useJobSearchStore((state) => state.filters);
	const transformed = transformedFilter(filters);
	const filterSerialized = JSON.stringify({
		payH: filters.minimumHourlyPayment,
		payT: filters.minimumTotalPayment,
		sch: filters.schedule,
		shifts: filters.shifts.map((s) => ({
			id: s.id,
			day: typeof s.day === "string" ? s.day : s.day.toISOString(),
			shifts: s.shifts.map((x) => ({
				id: x.id,
				in: typeof x.in === "string" ? x.in : x.in.toISOString(),
				out: typeof x.out === "string" ? x.out : x.out.toISOString(),
			})),
		})),
	});

	return useInfiniteQuery({
		queryKey: workerJobKeys.shifts(jobId ?? "", jobPlaceId, filterSerialized),
		queryFn: ({ pageParam = 0 }) =>
			JobApi.getWorkerShifts({
				jobId: jobId!,
				token,
				offset: pageParam,
				limit: 20,
				jobPlaceId:
					jobPlaceId && jobPlaceId.length > 0 ? jobPlaceId : undefined,
				minimumHourlyPayment: filters.minimumHourlyPayment ?? undefined,
				minimumTotalPayment: filters.minimumTotalPayment ?? undefined,
				schedule: filters.schedule ? true : undefined,
				schedules:
					transformed.schedules && transformed.schedules.length > 0
						? JSON.stringify(transformed.schedules)
						: undefined,
			}),
		initialPageParam: 0,
		getNextPageParam: (lastPage) =>
			lastPage.hasMore ? (lastPage.nextOffset ?? undefined) : undefined,
		enabled: !!jobId && !isPendingAuth && enabled,
		staleTime: 5 * 60 * 1000,
		gcTime: 30 * 60 * 1000,
		refetchOnWindowFocus: false,
		placeholderData: keepPreviousData,
	});
}
