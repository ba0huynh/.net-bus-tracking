import { Decisions } from "@/common/types/action.type";
import { ShiftUserStatusTypes } from "@/common/types/entity.type";
import type { SlotType } from "@/entities/slot.entity";
import ShiftApi from "@/features/shift/api/shift.api";
import { refreshJobShifts } from "@/features/shift-list-employer/job-shifts.query";
import type ShiftApiTypes from "@/features/shift/api/shift.api.type";
import {
	getShiftDetail,
	refreshShiftDetail,
	updateShiftDetail,
	updateShiftWorkers,
} from "./shift-detail.keys";
import type { ShiftWorkerType } from "./shift-detail-employer.type";

const toWorkerIds = (workerIds: string | string[]) =>
	Array.isArray(workerIds) ? workerIds : [workerIds];

/**
 * The employer's decision about workers on a shift — approve or reject an
 * applicant, remove someone, answer a leave request, or move them to a slot.
 *
 * The cached roster is changed with the outcome, so every screen showing the
 * shift — its detail page, the pending page, a slot picker — is in step
 * without re-reading.
 *
 * Resolves to whether the server took it. A refusal changes nothing here and
 * re-reads the shift instead: it usually means the roster on screen is behind
 * — the worker already left, or the slot was deleted.
 */
export async function handleShiftWorker(
	payload: ShiftApiTypes["handleWorker"]["payload"],
) {
	const { shiftId, type } = payload;
	const workerIds = toWorkerIds(payload.workerIds);

	const isTaken = await ShiftApi.handleWorker(payload);
	if (!isTaken) {
		await refreshShiftDetail(shiftId);
		return false;
	}

	const matches = (worker: ShiftWorkerType) => workerIds.includes(worker.id);
	updateShiftWorkers(shiftId, (workers) => {
		switch (type) {
			case "kick":
				return workers.filter((worker) => !matches(worker));

			case "status":
				if (payload.action === Decisions.Reject) {
					return workers.filter((worker) => !matches(worker));
				}
				return workers.map((worker) =>
					matches(worker)
						? { ...worker, status: ShiftUserStatusTypes.Approved }
						: worker,
				);

			// Moving someone to a slot approves them only if they were still
			// waiting; a worker who has confirmed stays confirmed. "No slot" is a
			// choice too, so a null is written rather than skipped.
			case "update":
				return workers.map((worker) =>
					matches(worker)
						? {
								...worker,
								slotId: payload.payload.slotId ?? null,
								status:
									worker.status === ShiftUserStatusTypes.Pending
										? ShiftUserStatusTypes.Approved
										: worker.status,
							}
						: worker,
				);

			default:
				return workers;
		}
	});
	return true;
}

/**
 * Saves an edit to a shift — or, for a recurring one, to as many of the series
 * as the employer chose.
 *
 * Only the name, head count, approval and lock time can change; the hours and
 * pay are fixed once a shift exists. The shifts already in the cache are
 * patched at once with the answer and then re-read.
 *
 * Only those: a recurrence edit can touch dozens of shifts, and there is no
 * reason to fetch ones nobody has opened.
 */
export async function updateShift(payload: ShiftApiTypes["patch"]["payload"]) {
	const updatedShifts = await ShiftApi.patch(payload);
	const held = updatedShifts.filter((item) => getShiftDetail(item.id));
	for (const item of held) {
		updateShiftDetail(item.id, (shift) => ({ ...shift, ...item }));
	}
	await Promise.all([
		...held.map((item) => refreshShiftDetail(item.id)),
		...Array.from(new Set(updatedShifts.map((item) => item.jobId))).map(
			(jobId) => refreshJobShifts(jobId),
		),
	]);
	return updatedShifts;
}

/** Replaces a shift's slots after the slot editor has saved them. */
export function setShiftSlots(shiftId: string, slots: SlotType[]) {
	updateShiftDetail(shiftId, (shift) => ({
		...shift,
		slots: slots.map((s) => ({ id: s.id, title: s.title, amount: s.amount })),
	}));
}
