import { skipToken, useQuery } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/hooks/auth.context";
import JobApi from "@/features/job/api/job.api";
import { pendingPaymentKeys } from "@/features/shift/api/pending-payment.keys";
import ShiftApi from "@/features/shift/api/shift.api";
import type { PendingWorkerJobType } from "@/features/shift/types/pending-worker.type";
import useActivitiesViewStore from "@/views/activities/activities-view.store";
import {
	type DueShiftList,
	employerActivityKeys,
	type JobApplicantList,
} from "./employer-activity.keys";

/**
 * The list is truncated server-side before grouping, so anything past this is
 * invisible without saying so. 500 is the endpoint's ceiling.
 */
const APPLICANT_LIMIT = 500;

/** The due-shift endpoint's ceiling. */
const DUE_LIMIT = 200;

/** Workers waiting to be let onto a shift, grouped by job. */
export function useShiftApplicants() {
	const { token } = useAuth();
	return useQuery({
		queryKey: employerActivityKeys.shiftApplicants,
		queryFn: () => ShiftApi.getPendingWorkers({ token: token! }),
		enabled: !!token,
	});
}

/**
 * Workers waiting to be let onto a job. `enabled` is the caller's: the queue
 * is only read once its tab has been opened.
 */
export function useJobApplicants(enabled: boolean) {
	const { token } = useAuth();
	return useQuery({
		queryKey: employerActivityKeys.jobApplicantList,
		queryFn: () =>
			JobApi.getPendingWorkers({ token: token!, limit: APPLICANT_LIMIT }),
		enabled: enabled && !!token,
	});
}

/**
 * How many job applicants are waiting, for the tab's count alone — a `limit=1`
 * read. `total` is counted server-side without the limit, so one row answers
 * "how many" without paying for the list.
 */
export function useJobApplicantCount(enabled: boolean) {
	const { token } = useAuth();
	return useQuery({
		queryKey: employerActivityKeys.jobApplicantCount,
		queryFn: async () =>
			(await JobApi.getPendingWorkers({ token: token!, limit: 1 })).total,
		enabled: enabled && !!token,
	});
}

/** Shifts whose end time has passed but that are still in progress. */
export function useDueShifts() {
	const { token } = useAuth();
	return useQuery({
		queryKey: employerActivityKeys.dueShifts,
		queryFn: () => ShiftApi.getDue({ token: token!, limit: DUE_LIMIT }),
		enabled: !!token,
	});
}

/** What a queue last read, without being a reason to read it. */
function useCached<T>(queryKey: readonly unknown[]) {
	return useQuery<T>({ queryKey, queryFn: skipToken }).data;
}

/**
 * Whether anything is waiting on the employer — the dot on the activities
 * tab. Each queue answers for itself once it has been read; until then, the
 * flag init sent for it stands in. So the dot goes out when the last thing is
 * dealt with, instead of staying on until the app is restarted.
 */
export function useHasEmployerActivity() {
	const flags = useActivitiesViewStore();
	const shiftApplicants = useCached<PendingWorkerJobType[]>(
		employerActivityKeys.shiftApplicants,
	);
	const jobApplicants = useCached<JobApplicantList>(
		employerActivityKeys.jobApplicantList,
	);
	const jobApplicantCount = useCached<number>(
		employerActivityKeys.jobApplicantCount,
	);
	const due = useCached<DueShiftList>(employerActivityKeys.dueShifts);
	const payments = useCached<{ workers: unknown[] }>(pendingPaymentKeys.list());

	const waitingApplicants =
		shiftApplicants || jobApplicants || jobApplicantCount !== undefined
			? (shiftApplicants?.length ?? 0) > 0 ||
				(jobApplicants?.total ?? jobApplicantCount ?? 0) > 0
			: flags.hasPendingWorkersAlert;
	return (
		waitingApplicants ||
		(due ? due.shifts.length > 0 : flags.hasDueShiftsAlert) ||
		(payments ? payments.workers.length > 0 : flags.hasPendingPaymentAlert)
	);
}
