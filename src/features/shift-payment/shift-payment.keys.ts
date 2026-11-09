import { queryClient } from "@/features/query/query-client";

/**
 * Cache keys for who is owed what on a shift, as its employer sees it. One
 * entry per shift.
 *
 * Apart from the hook in `shift-payment.query`, which needs the session: the
 * socket handler refreshes these from outside React.
 */
export const shiftPaymentKeys = {
	all: ["shift-payments"] as const,
	detail: (shiftId: string) => ["shift-payments", shiftId] as const,
};

/** Re-reads one shift's payments, or every shift's when none is given. */
export function refreshShiftPayments(shiftId?: string) {
	return queryClient.invalidateQueries({
		queryKey: shiftId ? shiftPaymentKeys.detail(shiftId) : shiftPaymentKeys.all,
	});
}
