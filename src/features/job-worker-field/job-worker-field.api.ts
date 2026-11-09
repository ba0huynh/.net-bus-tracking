import z from "zod";
import { parseData } from "@/common/functions/parseData";
import type { JobFieldType } from "@/common/types/job-field.type";
import API_ROUTES from "@/constants/route";
import api from "@/utils/api";
import {
	workerFieldDeleteSchema,
	workerFieldSchema,
	workerFieldValueSchema,
} from "./job-worker-field.type";

const JOB_URL = API_ROUTES.employer.jobs;

/** The job's field definitions. Order is not guaranteed — sort client-side. */
async function getFields({ token, jobId }: { token: string; jobId: string }) {
	return parseData(
		z.array(workerFieldSchema),
		await api.fetchJson(JOB_URL.detail(jobId).workerFields, {
			method: "GET",
			token,
		}),
	);
}

/**
 * Creates and renames in one call: omit `id` to create, include it to rename.
 *
 * **Not a full replace.** Fields left out are untouched, so sending `[]`
 * deletes nothing — removal is `deleteFields`, deliberately, so a half-loaded
 * editor cannot wipe the employer's columns.
 *
 * The response carries the server-generated ids for anything created, and it
 * is the only place to get them before a refetch.
 */
async function upsertFields({
	token,
	jobId,
	fields,
}: {
	token: string;
	jobId: string;
	fields: { id?: string; name: string; type?: JobFieldType }[];
}) {
	return parseData(
		z.array(workerFieldSchema),
		await api.fetchJson(JOB_URL.detail(jobId).workerFields, {
			method: "PUT",
			body: fields,
			token,
		}),
	);
}

/**
 * Removes definitions **and every worker's value for them**, by cascade, with
 * no undo. Takes no jobId: ids are globally unique.
 */
async function deleteFields({
	token,
	fieldIds,
}: {
	token: string;
	fieldIds: string[];
}) {
	const { deleted } = parseData(
		workerFieldDeleteSchema,
		await api.fetchJson(JOB_URL.workerFields, {
			method: "DELETE",
			body: fieldIds,
			token,
		}),
	);
	return deleted;
}

/**
 * One worker's values, with the value-row ids an edit form needs.
 *
 * Read from here rather than from the worker profile: the profile's `fields`
 * carries the *field* id and no value id, so a save built from it would send
 * every answer as a create and duplicate them.
 *
 * Every field on the job comes back whether the worker has answered or not —
 * the unanswered ones with `id: null, value: null`, which is exactly one row
 * per input.
 */
async function getWorkerValues({
	token,
	jobId,
	workerId,
}: {
	token: string;
	jobId: string;
	workerId: string;
}) {
	const res = await api.fetchJson<{ details?: { fields?: unknown } }>(
		JOB_URL.detail(jobId).workers.detail(workerId).detail,
		{ method: "GET", token },
	);
	return parseData(z.array(workerFieldValueSchema), res?.details?.fields ?? []);
}

/**
 * Sets one worker's values. `id` here is the **value** row's id, not the
 * field's — omit it the first time, send it to update. Getting those two the
 * wrong way round is the easy mistake, and there is no unique constraint on
 * (job, worker, field), so a create sent twice makes two rows.
 *
 * The response body is the literal string `"res"` and carries nothing; refetch
 * the worker for the new value ids.
 */
async function setWorkerValues({
	token,
	jobId,
	workerId,
	values,
}: {
	token: string;
	jobId: string;
	workerId: string;
	values: {
		id?: string;
		fieldId: string;
		/** One or the other: text fields send a value, upload fields send keys. */
		value?: string;
		keys?: string[];
	}[];
}) {
	await api.fetch(JOB_URL.detail(jobId).workers.detail(workerId).workerFields, {
		method: "PUT",
		body: values,
		token,
	});
}

const JobWorkerFieldApi = {
	getFields,
	getWorkerValues,
	upsertFields,
	deleteFields,
	setWorkerValues,
} as const;
export default JobWorkerFieldApi;
