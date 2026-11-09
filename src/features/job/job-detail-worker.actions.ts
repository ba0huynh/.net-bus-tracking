import ShiftApi from "@/features/shift/api/shift.api";
import type ShiftApiTypes from "@/features/shift/api/shift.api.type";
import { refreshMyShifts } from "@/features/shift-list-worker/my-shifts.keys";
import JobApi from "./api/job.api";
import type JobApiTypes from "./api/job.api.type";
import {
	getWorkerJob,
	refreshWorkerJob,
	refreshWorkerJobShifts,
	updateWorkerJob,
	updateWorkerJobShift,
} from "./job-detail-worker.keys";

/**
 * A fresh application clears the exit server-side. Patching only `status`
 * would leave the row reading "you were removed" next to an approved badge
 * until the next fetch.
 */
const clearedExit = {
	exit: null,
	exitAt: null,
	leftAt: null,
	deniedAt: null,
	kickAt: null,
} as const;

/** Applies to a job, and puts the outcome on the cached job. */
export async function applyToJob(payload: JobApiTypes["apply"]["payload"]) {
	const res = await JobApi.apply(payload);
	// The outcome lives in `data`; a refused application carries `error` there
	// instead and leaves the cached job alone.
	if (res.data.status) {
		const { status } = res.data;
		updateWorkerJob(payload.jobId, (job) => ({
			...job,
			status,
			...clearedExit,
		}));
	}
	return res;
}

/**
 * Leaving a job takes the worker off every shift on it, and the server
 * decides what that leaves behind — a shift can drop out of the job's list
 * entirely once they are no longer on it. So the job is re-read rather than
 * patched.
 */
export async function leaveJob({
	jobId,
	token,
}: JobApiTypes["leave"]["payload"]) {
	await JobApi.leave({ jobId, token });
	// Leaving a job takes its upcoming shifts with it.
	refreshMyShifts();
	await refreshWorkerJob(jobId);
}

/**
 * Hiding is a device-side preference on a job the worker keeps every other
 * relationship with, so the cached job is patched rather than re-read —
 * nothing else in the payload changes. Put back if the server refuses.
 */
export async function setJobHidden({
	jobId,
	token,
	hidden,
}: JobApiTypes["setHidden"]["payload"]) {
	const patch = (value: boolean) =>
		updateWorkerJob(jobId, (job) => ({ ...job, hidden: value }));
	patch(hidden);
	try {
		if (await JobApi.setHidden({ jobId, token, hidden })) return;
	} catch {
		// Falls through to the revert below — a refused call and a dropped
		// connection leave the same wrong banner on screen.
	}
	patch(!hidden);
}

/**
 * Turns auto-apply on or off for the job. The switch moves at once and goes
 * back if the server refuses — most likely because the worker is no longer on
 * the job — and the answer says which, so the screen can explain.
 */
export async function setJobAutoApply({
	jobId,
	token,
	enabled,
}: JobApiTypes["setAutoApply"]["payload"]) {
	const patch = (value: boolean) =>
		updateWorkerJob(jobId, (job) => ({ ...job, isAutoApply: value }));
	patch(enabled);
	try {
		if (await JobApi.setAutoApply({ jobId, token, enabled })) return true;
	} catch {
		// Same handling as a refusal: the switch is back either way.
	}
	patch(!enabled);
	// Their standing on the job may be what changed, so read it again.
	void refreshWorkerJob(jobId);
	return false;
}

/**
 * A hidden shift is absent from job detail entirely — the server stops
 * returning it — so the cached job drops it here rather than waiting for a
 * re-read to make the row vanish.
 */
export async function setJobShiftHidden({
	jobId,
	shiftId,
	token,
	hidden,
}: ShiftApiTypes["setHidden"]["payload"] & { jobId: string }) {
	const previous = getWorkerJob(jobId)?.shifts;
	if (hidden)
		updateWorkerJob(jobId, (job) => ({
			...job,
			shifts: job.shifts.filter((s) => s.id !== shiftId),
		}));
	try {
		if (await ShiftApi.setHidden({ shiftId, token, hidden })) return;
	} catch {
		// Same handling as a refusal: the row is back either way.
	}
	if (previous) updateWorkerJob(jobId, (job) => ({ ...job, shifts: previous }));
}

/** Applies to one shift of a job, and puts the outcome on the cached job. */
export async function applyToJobShift({
	shiftId,
	token,
	jobId,
}: {
	token: string;
	shiftId: string;
	jobId: string;
}) {
	const status = await ShiftApi.apply({ shiftId, token });
	// Refused with no status — a 403 such as `account-restricted`, already
	// explained by utils/api: the cached shift stays as it was rather than
	// losing its status.
	if (!status) return status;
	// A new shift on the worker's list — the calendar tab and the
	// availability calendar read it from there.
	refreshMyShifts();
	updateWorkerJobShift(jobId, shiftId, (shift) => ({
		...shift,
		status,
		...clearedExit,
	}));
	// Shift rows live in their own paginated query now. The lightweight job
	// detail no longer contains them. Reconcile the optimistic row with the
	// server so counts and any related shift data stay authoritative.
	await refreshWorkerJobShifts(jobId);
	updateWorkerJob(jobId, (job) => ({
		...job,
		// `status`, not `userStatus`: that is the field on the shift schema, and
		// the one the shift card reads for its badge and button. Writing any
		// other name left the card stuck on "Apply".
		shifts: job.shifts.map((s) =>
			s.id === shiftId ? { ...s, status, ...clearedExit } : s,
		),
	}));
	return status;
}

/** Confirms an employer-approved shift and updates both worker shift caches. */
export async function confirmJobShift({
	shiftId,
	token,
	jobId,
}: {
	token: string;
	shiftId: string;
	jobId: string;
}) {
	if (!(await ShiftApi.confirm({ shiftId, token }))) return false;
	refreshMyShifts();
	updateWorkerJobShift(jobId, shiftId, (shift) => ({
		...shift,
		status: "confirmed",
	}));
	await refreshWorkerJobShifts(jobId);
	updateWorkerJob(jobId, (job) => ({
		...job,
		shifts: job.shifts.map((shift) =>
			shift.id === shiftId ? { ...shift, status: "confirmed" as const } : shift,
		),
	}));
	return true;
}

/** Leaves or withdraws from a shift, then re-reads the server's exact exit state. */
export async function leaveJobShift({
	shiftId,
	token,
	jobId,
	reason,
}: {
	token: string;
	shiftId: string;
	jobId: string;
	reason?: string;
}) {
	const result = await ShiftApi.leave({ shiftId, token, reason });
	await Promise.all([refreshWorkerJob(jobId), refreshMyShifts()]);
	return result !== "not-found";
}
