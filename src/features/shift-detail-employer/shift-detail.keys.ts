import { queryClient } from "@/features/query/query-client";
import type {
	ShiftDetailEmployerType,
	ShiftWorkerType,
} from "./shift-detail-employer.type";

/** A shift as its employer sees it, with everyone on it. */
export type ShiftDetailWithWorkers = ShiftDetailEmployerType & {
	workers: ShiftWorkerType[];
};

/**
 * Cache keys for a shift as its employer sees it — the shift, its slots and
 * its roster together, one entry per shift, the way the endpoint returns them.
 *
 * Apart from the hook in `shift-detail.query`, which needs the session: the
 * socket handler and the employer's decisions change a roster from outside
 * React.
 */
export const shiftDetailKeys = {
	all: ["employer-shift"] as const,
	detail: (shiftId: string) => ["employer-shift", shiftId] as const,
};

/** The shift as last read, or undefined when it has not been. */
export function getShiftDetail(shiftId: string) {
	return queryClient.getQueryData<ShiftDetailWithWorkers>(
		shiftDetailKeys.detail(shiftId),
	);
}

/**
 * Changes one shift in place, for what is already known without asking the
 * server. Does nothing before that shift has been read: there is nothing to
 * patch, and the first read will bring the truth.
 */
export function updateShiftDetail(
	shiftId: string,
	update: (shift: ShiftDetailWithWorkers) => ShiftDetailWithWorkers,
) {
	queryClient.setQueryData<ShiftDetailWithWorkers>(
		shiftDetailKeys.detail(shiftId),
		(shift) => (shift ? update(shift) : shift),
	);
}

/** The same, for the roster alone. */
export function updateShiftWorkers(
	shiftId: string,
	update: (workers: ShiftWorkerType[]) => ShiftWorkerType[],
) {
	updateShiftDetail(shiftId, (shift) => ({
		...shift,
		workers: update(shift.workers),
	}));
}

/** Re-reads one shift; resolves once the re-read is done. */
export function refreshShiftDetail(shiftId: string) {
	return queryClient.invalidateQueries({
		queryKey: shiftDetailKeys.detail(shiftId),
	});
}
