import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/hooks/auth.context";
import JobApi from "./api/job.api";
import { employerJobKeys } from "./employer-jobs.keys";

/**
 * The jobs posted under one organization, or the personal ones for `null`.
 *
 * `enabled` is the caller's: the home screen waits for init, which hands over
 * this same list, rather than racing it with a request of its own.
 *
 * `deleted` reads the bin instead — deleted jobs not yet purged. Init knows
 * nothing about it, so it is only ever asked for, by whoever opens the bin.
 */
export function useEmployerJobs(
	organizationId: string | null,
	enabled = true,
	deleted = false,
) {
	const { token } = useAuth();
	return useQuery({
		queryKey: deleted
			? employerJobKeys.deleted(organizationId)
			: employerJobKeys.list(organizationId),
		queryFn: () =>
			JobApi.getListEmployer({
				token: token!,
				organizationId: organizationId ?? undefined,
				deleted,
			}),
		enabled: enabled && !!token,
	});
}
