import env from "@/../env";
import type { FormFields } from "@/common/interfaces/Job";
import { queryClient } from "@/features/query/query-client";
import api from "@/utils/api";

/**
 * Cache keys for a job's application form — the questions a worker answers
 * when applying. One list per job.
 */
export const jobFormFieldKeys = {
	all: ["job-form-fields"] as const,
	job: (jobId: string) => ["job-form-fields", jobId] as const,
};

/**
 * The server sends `order` as a string (a Postgres numeric), but it takes a
 * number back — an edited question sent as read was refused, so the link to a
 * worker field never saved.
 */
function normalizeOrder(fields: FormFields[]) {
	return fields.map((f) => ({ ...f, order: Number(f.order) }));
}

/** Public: a worker reads the form before they have anything to do with the job. */
export async function readJobFormFields(jobId: string) {
	const res = await api.fetch(`${env.API_URL}/jobs/${jobId}/form`, {
		method: "GET",
	});
	if (!res.ok) throw new Error(`job form: HTTP ${res.status}`);
	return normalizeOrder((await res.json()) as FormFields[]);
}

/**
 * The job's form, for callers outside React — the apply flow asks for it at
 * the moment of applying. `fresh` skips the cache: for when the server has
 * just said the form on screen was out of date.
 */
export function fetchJobFormFields(jobId: string, { fresh = false } = {}) {
	return queryClient.fetchQuery({
		queryKey: jobFormFieldKeys.job(jobId),
		queryFn: () => readJobFormFields(jobId),
		...(fresh ? { staleTime: 0 } : {}),
	});
}

/** The form as last read, or undefined when it has not been. */
export function getJobFormFields(jobId: string) {
	return queryClient.getQueryData<FormFields[]>(jobFormFieldKeys.job(jobId));
}

/**
 * Creates and changes questions. The answer carries the server's ids for the
 * ones created, and replaces their rows in each job's cached form.
 */
export async function saveJobFormFields(token: string, fields: FormFields[]) {
	if (fields.length === 0) return [];
	const res = await api.fetch(`${env.API_URL}/employer/jobs/form`, {
		method: "PUT",
		body: fields,
		token,
	});
	if (!res.ok) throw new Error(`save job form: HTTP ${res.status}`);
	const saved = normalizeOrder((await res.json()) as FormFields[]);
	for (const jobId of new Set(saved.map((f) => f.jobId))) {
		const incoming = saved.filter((f) => f.jobId === jobId);
		queryClient.setQueryData<FormFields[]>(
			jobFormFieldKeys.job(jobId),
			(current) =>
				current
					? [
							...current.map((f) => incoming.find((u) => u.id === f.id) ?? f),
							...incoming.filter((f) => !current.some((u) => u.id === f.id)),
						]
					: current,
		);
	}
	return saved;
}

/** Removes questions from a job's form. */
export async function deleteJobFormFields(
	token: string,
	jobId: string,
	fieldIds: string[],
) {
	if (fieldIds.length === 0) return;
	const res = await api.fetch(`${env.API_URL}/employer/jobs/form`, {
		method: "DELETE",
		body: fieldIds,
		token,
	});
	if (!res.ok) throw new Error(`delete job form fields: HTTP ${res.status}`);
	queryClient.setQueryData<FormFields[]>(
		jobFormFieldKeys.job(jobId),
		(current) => current?.filter((f) => !fieldIds.includes(f.id)),
	);
}
