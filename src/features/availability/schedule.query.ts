import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/hooks/auth.context";
import ScheduleServices from "@/services/Schedule";
import { convertSchemaSchedules, scheduleKeys } from "./schedule.keys";

/**
 * The signed-in worker's availability windows.
 *
 * `fetch: false` only watches the cache: for the job alert's badge, which
 * counts them when some screen has read them, and for its form while "always
 * available" is on and they do not matter.
 */
export function useSchedules({ fetch = true }: { fetch?: boolean } = {}) {
	const { token } = useAuth();
	return useQuery({
		queryKey: scheduleKeys.list,
		queryFn: async () =>
			convertSchemaSchedules(await ScheduleServices.get({ token: token! })),
		enabled: fetch && !!token,
	});
}
