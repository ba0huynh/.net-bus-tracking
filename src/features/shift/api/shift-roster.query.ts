import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/hooks/auth.context";
import ShiftApi from "./shift.api";

/** The endpoint's ceiling; no shift realistically has more people than this. */
const ROSTER_LIMIT = 500;

/**
 * Cache keys for everyone on a shift, as its employer sees them. One entry
 * per shift.
 */
export const shiftRosterKeys = {
	all: ["shift-roster"] as const,
	detail: (shiftId: string) => ["shift-roster", shiftId] as const,
};

/**
 * The whole roster of one shift, with its per-status counts.
 *
 * A 403 means the job behind this shift is not the signed-in employer's, and
 * a 404 that the shift is gone. Neither is a session problem, so both end up
 * as the query's error rather than sending the user back through login.
 *
 * Never taken as fresh: the roster changes on screens that do not know about
 * this cache — the shift detail, the worker's profile — so every time the
 * screen opens it is read again, with the last answer shown meanwhile.
 */
export function useShiftRoster(shiftId: string) {
	const { token } = useAuth();
	return useQuery({
		queryKey: shiftRosterKeys.detail(shiftId),
		queryFn: async () => {
			// Unfiltered on purpose: the job tab needs workers whose *shift*
			// status is anything at all, and `counts` comes back either way.
			const res = await ShiftApi.getWorkers({
				token: token!,
				shiftId,
				limit: ROSTER_LIMIT,
			});
			// parseData does not throw in a release build, so production has to
			// check for itself that this is a roster and not an error body.
			if (!res?.workers) throw new Error("shift roster unavailable");
			return res;
		},
		enabled: !!token && !!shiftId,
		staleTime: 0,
	});
}
