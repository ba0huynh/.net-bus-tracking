import { queryClient } from "@/features/query/query-client";
import type { WorkerGroupType } from "./worker-group.api";

/**
 * Cache keys for the employer's worker groups. `all` is the prefix of the rest.
 */
export const workerGroupKeys = {
	all: ["worker-groups"] as const,
	/** One list per organization; `null` is the personal one. */
	list: (organizationId: string | null) =>
		["worker-groups", "list", organizationId] as const,
	users: (groupId: string) => ["worker-groups", "users", groupId] as const,
	jobs: (groupId: string) => ["worker-groups", "jobs", groupId] as const,
};

/**
 * Changes one organization's list in place, for what a save has just made
 * certain. Does nothing before that list has been read.
 */
export function updateWorkerGroups(
	organizationId: string | null,
	update: (groups: WorkerGroupType[]) => WorkerGroupType[],
) {
	queryClient.setQueryData<WorkerGroupType[]>(
		workerGroupKeys.list(organizationId),
		(groups) => (groups ? update(groups) : groups),
	);
}

/** A group's members changed — its card reads them again when next opened. */
export function refreshWorkerGroupUsers(groupId: string) {
	return queryClient.invalidateQueries({
		queryKey: workerGroupKeys.users(groupId),
	});
}
