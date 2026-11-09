import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/hooks/auth.context";
import ShiftPaymentApi from "./shift-payment.api";
import { shiftPaymentKeys } from "./shift-payment.keys";

/**
 * Everyone on one shift and what they are owed for it.
 *
 * Waits for the session: opened cold — a deep link, a notification tap — the
 * stored token is not loaded yet, and asking without one put up the sign-in
 * screen for someone who was signed in all along.
 *
 * Never taken as fresh: the roster changes on screens that do not know about
 * this cache, and a stale list is what produces `worker-not-on-shift` — so
 * every time the screen opens it is read again, with the last answer shown
 * meanwhile.
 */
export function useShiftPayments(shiftId: string) {
	const { token } = useAuth();
	return useQuery({
		queryKey: shiftPaymentKeys.detail(shiftId),
		queryFn: () => ShiftPaymentApi.getPayments(shiftId, token!),
		enabled: !!token && !!shiftId,
		staleTime: 0,
	});
}
