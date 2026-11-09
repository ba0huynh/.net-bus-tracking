import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/hooks/auth.context";
import ShiftApi from "@/features/shift/api/shift.api";
import { myShiftKeys } from "./my-shifts.keys";

/**
 * The shifts the signed-in worker is on.
 *
 * `fetch: false` only watches the cache: for the month calendar's marks,
 * which show the list when some screen has read it and should not be the
 * reason it is read at start-up.
 */
export function useMyShifts({ fetch = true }: { fetch?: boolean } = {}) {
	const { token } = useAuth();
	return useQuery({
		queryKey: myShiftKeys.list,
		queryFn: () => ShiftApi.getMyShifts({ token: token! }),
		enabled: fetch && !!token,
	});
}
