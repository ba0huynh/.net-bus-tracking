import { queryOptions, useQuery } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/hooks/auth.context";
import JobWorkerFieldApi from "./job-worker-field.api";
import {
	jobWorkerFieldKeys,
	readJobWorkerFields,
} from "./job-worker-field.keys";

/**
 * The job's field definitions. `enabled` is the caller's: the form editor
 * only needs them once its picker is opened.
 */
export function useJobWorkerFields(jobId: string, enabled = true) {
	const { token } = useAuth();
	return useQuery({
		queryKey: jobWorkerFieldKeys.list(jobId),
		queryFn: () => readJobWorkerFields(token!, jobId),
		enabled: enabled && !!token && !!jobId,
	});
}

/**
 * One worker's values, with the value-row ids an edit form needs.
 *
 * Options rather than a hook: the editor asks once, when it is opened, and
 * works on that answer until it is saved — a list that re-read itself under
 * the form would move what the drafts are compared against.
 *
 * Never taken as fresh: a save built on value ids that have since changed
 * sends an existing answer as a create, and that makes a duplicate.
 */
export function workerFieldValuesQuery({
	token,
	jobId,
	workerId,
}: {
	token: string;
	jobId: string;
	workerId: string;
}) {
	return queryOptions({
		queryKey: jobWorkerFieldKeys.workerValues(jobId, workerId),
		queryFn: () =>
			JobWorkerFieldApi.getWorkerValues({ token, jobId, workerId }),
		staleTime: 0,
	});
}
