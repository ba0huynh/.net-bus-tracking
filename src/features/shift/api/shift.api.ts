import z from "zod";
import { parseData } from "@/common/functions/parseData";
import type { ApiResponse } from "@/common/types/api.type";
import API_ROUTES from "@/constants/route";
import { ShiftSchema } from "@/entities/shift.entity";
import { ShiftDetailEmployerSchema } from "@/features/shift-detail-employer/shift-detail-employer.type";
import { ShiftListWorkerItemSchema } from "@/features/shift-list-worker/shift-list-worker.type";
import api from "@/utils/api";
import { dueShiftListSchema } from "../types/due-shift.type";
import {
	type PayAllResultType,
	payAllPreparedSchema,
	pendingPaymentListSchema,
} from "../types/pending-payment.type";
import { pendingWorkerListSchema } from "../types/pending-worker.type";
import { shiftRosterSchema } from "../types/shift-worker-list.type";
import type ShiftApiTypes from "./shift.api.type";

const SHIFT_URL = API_ROUTES.shifts;

async function getDetailEmployer({
	token,
	id,
}: ShiftApiTypes["getDetailEmployer"]["payload"]) {
	return parseData(
		ShiftDetailEmployerSchema,
		await api.fetchJson(SHIFT_URL.detail(id).route, {
			method: "GET",
			token,
		}),
	);
}
async function apply({ token, shiftId }: ShiftApiTypes["apply"]["payload"]) {
	// Unwrapped here so callers keep working with the bare status; the envelope's
	// `message` is already handled centrally by utils/api.
	const { data } = await api.fetchJson<
		ApiResponse<ShiftApiTypes["apply"]["response"]>
	>(SHIFT_URL.detail(shiftId).apply, {
		method: "POST",
		token,
	});
	return data;
}
async function confirm({ token, shiftId }: ShiftApiTypes["confirm"]["payload"]) {
	const res = await api.fetch(SHIFT_URL.detail(shiftId).confirm, {
		method: "PATCH",
		token,
	});
	return res.ok;
}
/**
 * Leaves the shift, or raises a leave request — the server decides which and
 * says so in the response. See `docs/shift-leave.md`.
 *
 * `DELETE`, not `POST`: the same path with `POST` is *apply*, so the wrong verb
 * here silently re-applied the worker to the shift they were trying to leave.
 *
 * The body is a JSON-encoded string, so this comes back as `"delete"` or
 * `"request"` — not an object, and with no `{ data }` wrapper.
 *
 * A 404 means there is no membership row: the list is stale rather than the
 * request being wrong, so it is reported as such for the caller to refetch on.
 */
async function leave({
	token,
	shiftId,
	reason,
}: ShiftApiTypes["leave"]["payload"]) {
	const response = await api.fetch(SHIFT_URL.detail(shiftId).apply, {
		method: "DELETE",
		token,
		// Goes into the employer's notification, when they are told at all.
		...(reason ? { body: { reason } } : {}),
		// The caller reports the outcome itself, and a 404 here is a stale list
		// rather than something to put in front of the worker as a failure.
		silentMessage: true,
	});
	if (response.status === 404) return "not-found" as const;
	return (await response.json()) as ShiftApiTypes["leave"]["response"];
}

/**
 * Hides one shift from the worker's own search results, or puts it back.
 * Independent of applying and of any exit, and invisible to the employer.
 *
 * A hidden shift is absent from job detail entirely, so search is the only
 * place it can be undone from. See `docs/hide-job-shift.md`.
 */
async function setHidden({
	token,
	shiftId,
	hidden,
}: ShiftApiTypes["setHidden"]["payload"]) {
	const res = await api.fetch(SHIFT_URL.detail(shiftId).hidden, {
		method: "PUT",
		body: { hidden },
		token,
		// The row leaving the list is the feedback; the undo snackbar carries the
		// rest. A toast on top of it would say the same thing twice.
		silentMessage: true,
	});
	return res.ok;
}
async function deleteShifts({
	token,
	shiftId,
	...body
}: ShiftApiTypes["delete"]["payload"]) {
	const res = await api.fetch(SHIFT_URL.detail(shiftId).route, {
		method: "DELETE",
		token,
		body,
	});
	// A refusal — already ended, finished or cancelled — arrives with its own
	// message, which the fetch has already shown.
	return res.ok;
}

async function patch({
	token,
	shiftId,
	...body
}: ShiftApiTypes["patch"]["payload"]) {
	const raw = await api.fetchJson(SHIFT_URL.detail(shiftId).route, {
		method: "PATCH",
		token,
		body,
	});
	return parseData(z.array(ShiftSchema), raw);
}

async function handleWorker({
	token,
	shiftId,
	...body
}: ShiftApiTypes["handleWorker"]["payload"]) {
	const res = await api.fetch(SHIFT_URL.detail(shiftId).workers.route, {
		method: "PUT",
		token,
		body,
	});
	// Whether the server took the decision — it answers with no body either way.
	return res.ok;
}

/**
 * The whole roster for one shift, with per-status counts for a tab bar.
 *
 * `status` is repeatable — pass an array, never a comma string, which fails
 * validation. `counts` ignores both the filter and the limit, so drive empty
 * states off `counts.total` rather than off `workers.length`.
 *
 * A 403 here means the signed-in account does not own the job behind the
 * shift. It is not a stale session and must not trigger a re-login.
 */
async function getWorkers({
	token,
	shiftId,
	...params
}: ShiftApiTypes["getWorkers"]["payload"]) {
	return parseData(
		shiftRosterSchema,
		await api.fetchJson(SHIFT_URL.detail(shiftId).workers.route, {
			method: "GET",
			token,
			params,
		}),
	);
}

async function getMyShifts({
	token,
	...params
}: ShiftApiTypes["getMyShifts"]["payload"]) {
	return parseData(
		z.array(ShiftListWorkerItemSchema),
		await api.fetchJson(SHIFT_URL.route, { method: "GET", token, params }),
	);
}

async function getPendingWorkers({
	token,
	...filters
}: ShiftApiTypes["getPendingWorkers"]["payload"]) {
	// Only the filters that were asked for: sending `hidden=false` explicitly is
	// harmless, but an undefined would serialise as the string "undefined".
	const params: Record<string, string | number> = {};
	if (filters.hidden) params.hidden = "true";
	if (filters.jobId) params.jobId = filters.jobId;
	if (filters.shiftId) params.shiftId = filters.shiftId;
	if (filters.exit) params.exit = filters.exit;
	if (filters.status) params.status = filters.status;
	if (filters.limit) params.limit = filters.limit;

	// The endpoint answers { job: [...] }; callers only care about the list.
	const { job } = parseData(
		pendingWorkerListSchema,
		await api.fetchJson(SHIFT_URL.pendingWorkers, {
			method: "GET",
			token,
			params: Object.keys(params).length ? params : undefined,
		}),
	);
	return job;
}

/** The employer's shifts that have ended but are still in progress. */
async function getDue({ token, limit }: ShiftApiTypes["getDue"]["payload"]) {
	return parseData(
		dueShiftListSchema,
		await api.fetchJson(SHIFT_URL.due, {
			method: "GET",
			token,
			params: limit ? { limit } : undefined,
		}),
	);
}

/**
 * Marks an ended shift finished. True when it went through; otherwise the
 * server's reason has already been shown as a toast.
 */
async function finish({ token, shiftId }: ShiftApiTypes["finish"]["payload"]) {
	const res = await api.fetch(SHIFT_URL.detail(shiftId).finish, {
		method: "POST",
		token,
	});
	return res.ok;
}

/**
 * Marks every due shift finished — only one job's, given `jobId`. The ids it
 * finished, or null when the request failed — the server's message is shown
 * as a toast either way.
 */
async function finishAllDue({
	token,
	jobId,
}: {
	token: string;
	jobId?: string;
}) {
	const url = jobId
		? `${SHIFT_URL.dueFinish}?jobId=${encodeURIComponent(jobId)}`
		: SHIFT_URL.dueFinish;
	const res = await api.fetch(url, { method: "POST", token });
	if (!res.ok) return null;
	const body = (await res.json()) as { data?: { ids?: string[] } };
	return body.data?.ids ?? [];
}

/** Workers still owed money on finished shifts, each with a total. */
async function getPendingPayments({
	token,
	userId,
}: {
	token: string;
	/** Narrows the list to one worker. */
	userId?: string;
}) {
	return parseData(
		pendingPaymentListSchema,
		await api.fetchJson(SHIFT_URL.pendingPayments, {
			method: "GET",
			token,
			params: userId ? { userId } : undefined,
		}),
	);
}

/**
 * Everything one worker is owed, as one payment: the amount, where to send
 * it, and the shift ids it covers. Null when they have nothing outstanding.
 */
async function preparePayAll({
	token,
	userId,
}: {
	token: string;
	userId: string;
}) {
	const res = await api.fetch(SHIFT_URL.pendingPaymentsPrepare, {
		method: "POST",
		token,
		body: { userId },
		// The sheet shows the failure itself; a toast on top would repeat it.
		silentMessage: true,
	});
	if (!res.ok) return null;
	return parseData(payAllPreparedSchema, await res.json());
}

/**
 * Marks the worker paid on exactly the shifts `preparePayAll` handed back.
 * Null when the request failed; the server's message is already a toast.
 */
async function confirmPayAll({
	token,
	userId,
	shiftIds,
}: {
	token: string;
	userId: string;
	shiftIds: string[];
}) {
	const res = await api.fetch(SHIFT_URL.pendingPaymentsConfirm, {
		method: "POST",
		token,
		body: { userId, shiftIds },
	});
	if (!res.ok) return null;
	const body = (await res.json()) as { data?: PayAllResultType };
	return body.data ?? null;
}

async function createShift({
	token,
	...body
}: ShiftApiTypes["create"]["payload"]) {
	return await api.fetch(SHIFT_URL.route, {
		method: "POST",
		token,
		body,
	});
}

const ShiftApi = {
	getDetailEmployer,
	apply,
	confirm,
	leave,
	handleWorker,
	create: createShift,
	patch,
	getMyShifts,
	getPendingWorkers,
	getWorkers,
	setHidden,
	getDue,
	finish,
	finishAllDue,
	getPendingPayments,
	preparePayAll,
	confirmPayAll,
	delete: deleteShifts,
} as const;
export default ShiftApi;
