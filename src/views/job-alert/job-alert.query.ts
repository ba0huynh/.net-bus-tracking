import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/hooks/auth.context";
import JobAlertApi from "./api/job-alert.api";
import { jobAlertKeys } from "./job-alert.keys";

/**
 * The signed-in worker's job alert, `null` when they have none.
 *
 * `fetch: false` only watches the cache: for the tab bar's and the profile's
 * badge, which should not be the reason it is read at start-up.
 */
export function useJobAlert({ fetch = true }: { fetch?: boolean } = {}) {
	const { token } = useAuth();
	return useQuery({
		queryKey: jobAlertKeys.detail,
		queryFn: () => JobAlertApi.get({ token: token! }),
		enabled: fetch && !!token,
		// Not on coming back to the app: the answer fills the form, and one that
		// differs arriving mid-edit would reset what the worker has typed.
		refetchOnWindowFocus: false,
	});
}
