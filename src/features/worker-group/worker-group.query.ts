import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/hooks/auth.context";
import WorkerGroupApi from "./worker-group.api";
import { workerGroupKeys } from "./worker-group.keys";

/**
 * One organization's groups, or the personal ones for `null` — not "all of
 * them", the groups with no organization. Shared by the groups screen and the
 * group form reached from it.
 */
export function useWorkerGroups(organizationId: string | null) {
	const { token } = useAuth();
	return useQuery({
		queryKey: workerGroupKeys.list(organizationId),
		queryFn: () => WorkerGroupApi.getList({ token: token!, organizationId }),
		enabled: !!token,
	});
}

/** The workers in one group. */
export function useWorkerGroupUsers(groupId: string) {
	const { token } = useAuth();
	return useQuery({
		queryKey: workerGroupKeys.users(groupId),
		queryFn: () => WorkerGroupApi.getUsers({ token: token!, groupId }),
		enabled: !!token,
	});
}

/** The jobs one group is attached to. */
export function useWorkerGroupJobs(groupId: string) {
	const { token } = useAuth();
	return useQuery({
		queryKey: workerGroupKeys.jobs(groupId),
		queryFn: () => WorkerGroupApi.getJobs({ token: token!, groupId }),
		enabled: !!token,
	});
}
