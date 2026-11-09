import type { PendingApplicantJobType } from "@/features/job/types/pending-worker-employer.type";
import { queryClient } from "@/features/query/query-client";
import type { DueShiftType } from "@/features/shift/types/due-shift.type";
import type { PendingWorkerJobType } from "@/features/shift/types/pending-worker.type";

/**
 * Cache keys for what is waiting on the employer — the activities tab's
 * queues. `all` is the prefix of the rest, so invalidating it re-reads every
 * queue that is on screen. (The awaiting-payment queue has its own keys: the
 * pay-out screens share it.)
 */
export const employerActivityKeys = {
	all: ["employer-activity"] as const,
	/** Workers waiting on a shift of a job. */
	shiftApplicants: ["employer-activity", "shift-applicants"] as const,
	/** Both job-applicant reads, the list and the count-only probe. */
	jobApplicants: ["employer-activity", "job-applicants"] as const,
	jobApplicantList: ["employer-activity", "job-applicants", "list"] as const,
	jobApplicantCount: ["employer-activity", "job-applicants", "count"] as const,
	/** Shifts that have ended but are not marked finished. */
	dueShifts: ["employer-activity", "due-shifts"] as const,
};

export type JobApplicantList = {
	jobs: PendingApplicantJobType[];
	total: number;
};
export type DueShiftList = { shifts: DueShiftType[]; total: number };

/** Something was decided elsewhere: re-read the queues on screen. */
export function refreshEmployerActivity() {
	return queryClient.invalidateQueries({ queryKey: employerActivityKeys.all });
}

/** Re-reads the job-applicant queue, or only its count while the list is unread. */
export function refreshJobApplicants() {
	return queryClient.invalidateQueries({
		queryKey: employerActivityKeys.jobApplicants,
	});
}

export function refreshDueShifts() {
	return queryClient.invalidateQueries({
		queryKey: employerActivityKeys.dueShifts,
	});
}

/** The shift queue as last read, or undefined when it has not been. */
export function getShiftApplicants() {
	return queryClient.getQueryData<PendingWorkerJobType[]>(
		employerActivityKeys.shiftApplicants,
	);
}

/**
 * Drops workers whose shift decision has landed, along with any shift — and
 * job — left with nobody waiting, so the screen does not keep an empty card
 * around until the next re-read.
 */
export function removeShiftApplicants(
	decided: { workerId: string; shiftId: string }[],
) {
	queryClient.setQueryData<PendingWorkerJobType[]>(
		employerActivityKeys.shiftApplicants,
		(jobs) =>
			jobs
				?.map((job) => ({
					...job,
					shifts: job.shifts
						.map((shift) => ({
							...shift,
							workers: shift.workers.filter(
								(worker) =>
									!decided.some(
										(d) =>
											d.shiftId === shift.shiftId && d.workerId === worker.id,
									),
							),
						}))
						.filter((shift) => shift.workers.length > 0),
				}))
				.filter((job) => job.shifts.length > 0),
	);
}

/** The same, for the job-application queue. */
export function removeJobApplicants(
	decided: { workerId: string; jobId: string }[],
) {
	queryClient.setQueryData<JobApplicantList>(
		employerActivityKeys.jobApplicantList,
		(list) => {
			if (!list) return list;
			const jobs = list.jobs
				.map((job) => ({
					...job,
					workers: job.workers.filter(
						(worker) =>
							!decided.some(
								(d) => d.jobId === job.jobId && d.workerId === worker.id,
							),
					),
				}))
				.filter((job) => job.workers.length > 0);
			const count = (rows: PendingApplicantJobType[]) =>
				rows.reduce((sum, job) => sum + job.workers.length, 0);
			// Kept in step by subtraction rather than recounted: the total covers
			// applicants beyond the ones this page is holding.
			return {
				jobs,
				total: Math.max(0, list.total - (count(list.jobs) - count(jobs))),
			};
		},
	);
}

/** Drops shifts once they have been marked finished. */
export function removeDueShifts(shiftIds: string | string[]) {
	const ids = Array.isArray(shiftIds) ? shiftIds : [shiftIds];
	queryClient.setQueryData<DueShiftList>(
		employerActivityKeys.dueShifts,
		(list) => {
			if (!list) return list;
			const shifts = list.shifts.filter((s) => !ids.includes(s.id));
			return {
				shifts,
				total: Math.max(0, list.total - (list.shifts.length - shifts.length)),
			};
		},
	);
}
