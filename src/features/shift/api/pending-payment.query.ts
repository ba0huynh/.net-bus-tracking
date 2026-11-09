import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { pendingPaymentKeys } from "./pending-payment.keys";
import ShiftApi from "./shift.api";

/**
 * Everyone the employer still owes on finished shifts, with the total — the
 * awaiting-payment tab. Never taken as fresh, for the reason below.
 */
export function usePendingPayments() {
	const { token } = useAuth();
	return useQuery({
		queryKey: pendingPaymentKeys.list(),
		queryFn: () => ShiftApi.getPendingPayments({ token: token! }),
		enabled: !!token,
		staleTime: 0,
	});
}

/**
 * What the employer still owes one worker, shift by shift.
 *
 * Never taken as fresh: this is money, and the list changes from places that
 * do not know about this cache — so every time the screen opens it is read
 * again, with the last answer shown meanwhile.
 */
export function useWorkerPendingPayments(userId: string) {
	const { token } = useAuth();
	return useQuery({
		queryKey: pendingPaymentKeys.list(userId),
		queryFn: () => ShiftApi.getPendingPayments({ token: token!, userId }),
		enabled: !!token && !!userId,
		staleTime: 0,
	});
}
