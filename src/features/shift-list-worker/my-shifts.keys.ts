import { queryClient } from "@/features/query/query-client";
import type { ShiftListWorkerItem } from "./shift-list-worker.type";

/**
 * Cache keys for the shifts the signed-in worker is on.
 *
 * Apart from the hooks in `my-shifts.query`, which need the session: stores
 * and the socket handler change this list from outside React.
 */
export const myShiftKeys = {
	all: ["my-shifts"] as const,
	list: ["my-shifts", "list"] as const,
};

/**
 * The worker's shifts changed somewhere — they applied, left a job, an
 * employer decided on them. Re-reads the list if a screen is showing it and
 * marks it to be read again otherwise; resolves once that re-read is done.
 */
export function refreshMyShifts() {
	return queryClient.invalidateQueries({ queryKey: myShiftKeys.all });
}

/**
 * Changes the list in place, for what is already known without asking the
 * server. Does nothing before the list has been read: there is nothing to
 * patch, and the first read will bring the truth.
 */
export function updateMyShifts(
	update: (shifts: ShiftListWorkerItem[]) => ShiftListWorkerItem[],
) {
	queryClient.setQueryData<ShiftListWorkerItem[]>(myShiftKeys.list, (shifts) =>
		shifts ? update(shifts) : shifts,
	);
}

/** The list as last read, or undefined when it has not been. */
export function getMyShifts() {
	return queryClient.getQueryData<ShiftListWorkerItem[]>(myShiftKeys.list);
}
