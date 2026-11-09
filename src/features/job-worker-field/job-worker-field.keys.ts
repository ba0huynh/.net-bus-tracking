import type { WorkerField } from "@/common/interfaces/employer/Job";
import type { JobFieldType } from "@/common/types/job-field.type";
import { queryClient } from "@/features/query/query-client";
import JobWorkerFieldApi from "./job-worker-field.api";

/** Cache keys for the employer's own columns on a job's workers. */
export const jobWorkerFieldKeys = {
	all: ["job-worker-fields"] as const,
	/** Every list of definitions, whichever job. */
	lists: ["job-worker-fields", "list"] as const,
	list: (jobId: string) => ["job-worker-fields", "list", jobId] as const,
	workerValues: (jobId: string, workerId: string) =>
		["job-worker-fields", jobId, "values", workerId] as const,
};

/** A job's field definitions, in the shape the screens use. */
export async function readJobWorkerFields(token: string, jobId: string) {
	return (await JobWorkerFieldApi.getFields({ jobId, token })).map(
		(f): WorkerField => ({ id: f.id, name: f.name, type: f.type, jobId }),
	);
}

/**
 * Creates and renames fields — omit `id` to create, include it to rename.
 * The answer carries the server's ids, and replaces the rows in the job's
 * cached list.
 */
export async function saveJobWorkerFields({
	jobId,
	token,
	fields,
}: {
	jobId: string;
	token: string;
	fields: { name: string; id?: string; type?: JobFieldType }[];
}) {
	if (fields.length === 0) return [];
	const saved = (
		await JobWorkerFieldApi.upsertFields({ jobId, fields, token })
	).map((f): WorkerField => ({ id: f.id, name: f.name, type: f.type, jobId }));
	queryClient.setQueryData<WorkerField[]>(
		jobWorkerFieldKeys.list(jobId),
		(current) =>
			current
				? [
						...current.map((f) => saved.find((u) => u.id === f.id) ?? f),
						...saved.filter((f) => !current.some((u) => u.id === f.id)),
					]
				: current,
	);
	return saved;
}

/**
 * Removes field definitions, and every worker's value for them. Reconciled
 * against what the server actually removed, not what was asked: ids that are
 * not this employer's are skipped silently, and dropping them here would hide
 * fields that still exist.
 */
export async function deleteJobWorkerFields({
	token,
	fieldIds,
}: {
	token: string;
	fieldIds: string[];
}) {
	if (fieldIds.length === 0) return;
	const deleted = await JobWorkerFieldApi.deleteFields({ fieldIds, token });
	queryClient.setQueriesData<WorkerField[]>(
		{ queryKey: jobWorkerFieldKeys.lists },
		(current) => current?.filter((f) => !deleted.includes(f.id)),
	);
}
