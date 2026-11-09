import { queryClient } from "@/features/query/query-client";

/**
 * Cache keys for the workers an employer still owes on finished shifts.
 *
 * One list per narrowing — everyone, or a single worker — and `all` is the
 * prefix of each, so invalidating it re-reads whichever are cached.
 *
 * Apart from the hook in `pending-payment.query`, which needs the session: the
 * socket handler refreshes these from outside React.
 */
export const pendingPaymentKeys = {
	all: ["pending-payments"] as const,
	list: (userId?: string) =>
		["pending-payments", "list", userId ?? null] as const,
};

/**
 * A payment was recorded, or a worker confirmed one. Re-reads the lists on
 * screen now and marks the rest to be read again when next shown.
 */
export function refreshPendingPayments() {
	return queryClient.invalidateQueries({ queryKey: pendingPaymentKeys.all });
}
