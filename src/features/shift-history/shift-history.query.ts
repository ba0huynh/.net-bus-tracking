import type { ShiftPaymentStatusType } from "@/features/shift-payment/shift-payment.type";
import ShiftHistoryApi from "./shift-history.api";

export type ShiftHistoryFilters = {
	from: Date | null;
	to: Date | null;
	/** Left out for "all". */
	paymentStatus?: ShiftPaymentStatusType;
};

/**
 * Cache keys for the worker's shift history.
 *
 * `all` is the prefix of every list, so one `invalidateQueries({ queryKey:
 * shiftHistoryKeys.all })` re-reads whichever filters are cached — the thing
 * to call from anywhere else that changes a finished shift.
 */
export const shiftHistoryKeys = {
	all: ["shift-history"] as const,
	list: ({ from, to, paymentStatus }: ShiftHistoryFilters) =>
		[
			"shift-history",
			"list",
			{
				from: from?.toISOString() ?? null,
				to: to?.toISOString() ?? null,
				paymentStatus: paymentStatus ?? null,
			},
		] as const,
};

/** One page of the history, for `useInfiniteQuery`. */
export const fetchShiftHistoryPage = (
	filters: ShiftHistoryFilters,
	page: number,
) => ShiftHistoryApi.getHistory({ ...filters, page });
