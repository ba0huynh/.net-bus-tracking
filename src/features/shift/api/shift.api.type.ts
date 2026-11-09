import type { Decision, RecurrenceAction } from "@/common/types/action.type";
import type {
	ShiftUserExitType,
	ShiftUserStatusType,
} from "@/common/types/entity.type";

import type { RecurrenceRule } from "@/common/types/recurence.type";
import type { ShiftType } from "@/entities/shift.entity";

/** The roster tab bar filters on either kind. */
type RosterFilter = ShiftUserStatusType | ShiftUserExitType;

type getDetailEmployerPayload = {
	token: string;
	id: string;
};
type ApplyPayload = {
	token: string;
	shiftId: string;
};
type LeavePayload = {
	token: string;
	shiftId: string;
	/** Why, for the employer — only sent on when they are notified. */
	reason?: string;
};
/** The state to end up in, never a toggle — see `docs/hide-job-shift.md`. */
type SetHiddenPayload = {
	token: string;
	shiftId: string;
	hidden: boolean;
};
/**
 * Every filter is optional and they combine. See `docs/hidden-workers.md`.
 *
 * An id belonging to another employer returns an **empty list**, never a 403 —
 * these are filters, not authorisation, so empty must not read as "not found".
 */
type GetPendingWorkersPayload = {
	token: string;
	/** `true` flips to the workers who left, were denied, or were removed. */
	hidden?: boolean;
	jobId?: string;
	shiftId?: string;
	/** How they went. Ignored unless `hidden`. */
	exit?: ShiftUserExitType;
	/**
	 * What they **were** when they went — frozen at that moment, not a claim
	 * about now. Defaults to `pending` without `hidden`, and to *all* with it.
	 */
	status?: ShiftUserStatusType;
	/** 1–200, server default 100. */
	limit?: number;
};
type GetWorkersPayload = {
	token: string;
	shiftId: string;
	/**
	 * Repeatable: an array becomes `?status=a&status=b`. A comma string is not a
	 * valid enum value and fails with a 400.
	 *
	 * Takes an exit as well as a status — the server splits them, matching
	 * statuses against workers still on the shift and exits against those who
	 * are off, so the two never overlap.
	 */
	status?: RosterFilter | RosterFilter[];
	/** 1–500, server default 200. Never affects `counts`. */
	limit?: number;
};

type DeletePayload = {
	shiftId: string;
	token: string;
	type: RecurrenceAction;
	/** Why it is called off — the body of the notification its workers get. */
	reason?: string;
};
/**
 * What can still be changed on a shift that exists. Its hours, pay and work
 * duration are fixed — the server refuses an edit that touches them.
 */
type PatchPayload = Partial<
	Pick<
		ShiftType,
		| "approvalRequired"
		| "isUrgent"
		| "notes"
		| "visibility"
		| "lockTime"
		| "numberOfWorkers"
		| "maxPaymentAmount"
		| "jobPlaceId"
	> & { type: RecurrenceAction }
> & { token: string; shiftId: string };

/**
 * `"delete"` — off the shift. `"request"` — still on it, awaiting the employer.
 * `"not-found"` is ours, not the servers: a 404 means the list is stale.
 */
type LeaveResponse = "delete" | "not-found";
type WorkerActionBase = {
	token: string;
	shiftId: string;
} & {
	workerIds: string | string[];
};

type CreateShiftPayload = {
	token: string;
	date: Date;

	jobId: string;
	jobPlaceId?: string | null;
	jobPlaceIds?: string[];
	recurrenceRule?: RecurrenceRule;
	shifts: (Pick<ShiftType, "startTime" | "endTime"> &
		Partial<
			Pick<
				ShiftType,
				| "numberOfWorkers"
				| "paymentAmount"
				| "maxPaymentAmount"
				| "approvalRequired"
				| "isUrgent"
				| "notes"
				| "jobPlaceId"
			>
		> & {
			jobPlaceIds?: string[];
			recurrenceRule?: RecurrenceRule | null;
			/**
			 * How long of the shift the worker actually has to be there, as a
			 * Postgres interval ("HH:MM:SS"). Absent means the whole shift.
			 */
			workDuration?: string;
		})[];

};

type HandleWorkerPayload =
	| ({
			type: "kick" /** Told to the workers removed. */;
			reason?: string;
	  } & WorkerActionBase)
	| ({
			type: "status";
			action: Decision;
	  } & WorkerActionBase)
	| ({
			type: "update";
			payload: { slotId?: string | null };
	  } & WorkerActionBase);

type GetDuePayload = {
	token: string;
	/** 1–200, server default 100. */
	limit?: number;
};
type FinishPayload = {
	token: string;
	shiftId: string;
};

type GetMyShiftsPayload = {
	token: string;
	status?: ShiftUserStatusType;
};

/**
 * The worker's new status on the shift: "confirmed" when the shift takes them
 * outright, "pending" when the employer still has to approve.
 *
 * There is no third answer any more — the 12-hour `was-leave` block after
 * leaving a shift is gone, and re-applying revives the same row.
 */
type ApplyResponse = "pending" | "confirmed";

type ShiftApiTypes = {
	create: { payload: CreateShiftPayload };
	getDetailEmployer: { payload: getDetailEmployerPayload };
	apply: { payload: ApplyPayload; response: ApplyResponse };
	confirm: { payload: ApplyPayload };
	leave: { payload: LeavePayload; response: LeaveResponse };
	setHidden: { payload: SetHiddenPayload };
	delete: { payload: DeletePayload };
	patch: { payload: PatchPayload };
	handleWorker: { payload: HandleWorkerPayload };
	getMyShifts: {
		payload: GetMyShiftsPayload;
	};
	getPendingWorkers: { payload: GetPendingWorkersPayload };
	getWorkers: { payload: GetWorkersPayload };
	getDue: { payload: GetDuePayload };
	finish: { payload: FinishPayload };
};
export default ShiftApiTypes;
