import * as z from "zod";
import { parseData } from "@/common/functions/parseData";
import { ImageResponseSchema } from "@/common/types/image.type";
import API_ROUTES from "@/constants/route";
import { CategorySchema } from "@/entities/category.entity";
import { JobSchema } from "@/entities/job.entity";
import { JobDetailEmployerSchema } from "@/features/job/types/job-detail-employer.type";
import { JobItemEmployerSchema } from "@/features/job/types/job-list-employer.type";
import { pendingApplicantListSchema } from "@/features/job/types/pending-worker-employer.type";
import { WorkerProfileEmployerSchema } from "@/features/job/types/worker-profile-employer.type";
import { JobSearchSchema } from "@/features/job-search/search.type";
import { shiftItemDataSchema } from "@/features/job-search/search-shift.type";
import { JobWorkerSchema } from "@/features/job-worker-list/job-worker.type";
import {
	ShiftListEmployerPageSchema,
	ShiftListEmployerSchema,
} from "@/features/shift-list-employer/shift-list-employer.type";
import FileService from "@/services/File";
import api, { HandledRefusalError, wasHandledGlobally } from "@/utils/api";
import {
	PaginatedWorkerShiftsSchema,
	WorkerJobDetailSchema,
} from "../types/job-detail-worker.type";
import type JobApiTypes from "./job.api.type";

const JOB_URL = API_ROUTES.jobs;

const getDetail = {
	worker: async ({
		token,
		id,
	}: JobApiTypes["getDetail"]["worker"]["payload"]) => {
		return parseData(
			WorkerJobDetailSchema,
			await api.fetchJson(JOB_URL.detail(id).route, { method: "GET", token }),
		);
	},
	employer: async ({
		token,
		id,
	}: JobApiTypes["getDetail"]["employer"]["payload"]) => {
		return parseData(
			JobDetailEmployerSchema,
			// Throws on a refusal: a missing job, or someone else's, answers with a
			// message, and the edit form must not be opened on that as if it were
			// the job.
			await okJson(
				await api.fetch(JOB_URL.detail(id).employer, {
					method: "GET",
					token,
					silentMessage: true,
				}),
			),
		);
	},
};
async function search({ token, ...body }: JobApiTypes["search"]["payload"]) {
	return parseData(
		z.array(JobSearchSchema),
		await api.fetchJson(JOB_URL.search.route, {
			method: "POST",
			body,
			token,
		}),
	);
}

async function getCheckHasPendingShiftWorker(token: string, jobId: string) {
	return parseData(
		z.boolean(),
		await api.fetchJson(JOB_URL.detail(jobId).checkHasPendingShiftWorker, {
			method: "GET",
			token,
		}),
	);
}

async function getListEmployer({
	token,
	organizationId,
	deleted,
}: JobApiTypes["getListEmployer"]["payload"]) {
	return parseData(
		JobItemEmployerSchema.array(),
		await api.fetchJson(JOB_URL.employer, {
			method: "GET",
			token,
			// Through `params` rather than concatenated on: the helper writes the
			// "?" that a hand-built query string here was missing, which turned
			// /jobs/employer?organizationId=x into /jobs/employerorganizationId=x —
			// a path that matches the /jobs/:jobId route instead and answers with
			// something that is not this list.
			//
			// Omitted entirely when there is no organization: absent means "jobs with
			// no organization" to the server, which is exactly the personal list.
			params:
				organizationId || deleted
					? {
							...(organizationId ? { organizationId } : {}),
							...(deleted ? { deleted: "true" } : {}),
						}
					: undefined,
		}),
	);
}
/**
 * Every applicant waiting on a decision, across all the employer's jobs,
 * already grouped by job. Scoped server-side to the signed-in account.
 *
 * `limit` caps the flat (job, worker) rows *before* grouping, so a truncated
 * response can cut a job off mid-list with nothing in the payload saying so —
 * compare `total` against the applicants received before presenting per-job
 * counts as complete.
 */
async function getPendingWorkers({
	token,
	...filters
}: JobApiTypes["getPendingWorkers"]["payload"]) {
	// Built key by key: an undefined would serialise as the string "undefined".
	const params: Record<string, string | number> = {};
	if (filters.limit) params.limit = filters.limit;
	if (filters.hidden) params.hidden = "true";
	if (filters.exit) params.exit = filters.exit;
	if (filters.jobId) params.jobId = filters.jobId;

	return parseData(
		pendingApplicantListSchema,
		await api.fetchJson(JOB_URL.pendingWorkers, {
			method: "GET",
			token,
			params: Object.keys(params).length ? params : undefined,
		}),
	);
}
async function deleteJob({ token, id }: JobApiTypes["delete"]["payload"]) {
	await api.fetch(JOB_URL.detail(id).route, { method: "DELETE", token });
}
/**
 * Brings a deleted job back. True when it was restored; false when it could not
 * be — not the owner's, or already purged — which the caller says itself.
 */
async function restoreJob({ token, id }: JobApiTypes["restore"]["payload"]) {
	const res = await api.fetch(JOB_URL.detail(id).restore, {
		method: "POST",
		token,
		silentMessage: true,
	});
	return res.ok;
}
/**
 * Copies a job — its details, pictures, categories and application form, but
 * not its shifts or workers. `ok` when it was copied. Otherwise `handled`
 * says whether the refusal was already explained (a restriction, the seller
 * commitment — see utils/api); if not — not the caller's to copy, or deleted —
 * the caller says so itself.
 */
async function duplicateJob({
	token,
	id,
}: JobApiTypes["duplicate"]["payload"]) {
	const res = await api.fetch(JOB_URL.detail(id).duplicate, {
		method: "POST",
		token,
		silentMessage: true,
	});
	return { ok: res.ok, handled: !res.ok && wasHandledGlobally(res) };
}
/**
 * Deletes a job in the bin for good, now. True when it was; false when it
 * could not be — not the caller's to delete, or already gone.
 */
async function purgeJob({ token, id }: JobApiTypes["purge"]["payload"]) {
	const res = await api.fetch(JOB_URL.bin(id), {
		method: "DELETE",
		token,
		silentMessage: true,
	});
	return res.ok;
}
/** Empties the bin being viewed, for the jobs the caller may. True when it went through. */
async function purgeAllJobs({
	token,
	organizationId,
}: JobApiTypes["purgeAll"]["payload"]) {
	const res = await api.fetch(JOB_URL.bin.route, {
		method: "DELETE",
		token,
		params: organizationId ? { organizationId } : undefined,
		silentMessage: true,
	});
	return res.ok;
}
/**
 * Applying answers 200 for every outcome, in a `{ message, data }` envelope:
 * `data` carries `status` when the worker is on the job and `error` when the
 * application was refused. Callers branch on `data`, and show `message`, which
 * the server has already translated for the request's locale.
 */
async function apply({
	token,
	jobId,
	...body
}: JobApiTypes["apply"]["payload"]) {
	const res = await api.fetchJson<
		JobApiTypes["apply"]["response"] & JobApiTypes["apply"]["response"]["data"]
	>(JOB_URL.detail(jobId).apply, {
		method: "POST",
		body,
		token,
	});
	// Normalised, so one caller shape works against a server that answers with
	// the bare `{ status | error }` this endpoint used to return.
	return {
		message: res?.message ?? "",
		data: res?.data ?? { status: res?.status, error: res?.error },
	} satisfies JobApiTypes["apply"]["response"];
}
async function leave({ token, jobId }: JobApiTypes["leave"]["payload"]) {
	await api.fetch(JOB_URL.detail(jobId).apply, { method: "DELETE", token });
}
/**
 * Hides the job from the worker's own search results, or puts it back.
 * Touches nothing else on their row — status, consent and any exit survive —
 * and the employer is never told. See `docs/hide-job-shift.md`.
 *
 * Answers whether it took, so an optimistic removal has something to roll back
 * on: `api.fetch` reports a refusal as a non-ok response, not a throw.
 */
async function setHidden({
	token,
	jobId,
	hidden,
}: JobApiTypes["setHidden"]["payload"]) {
	const res = await api.fetch(JOB_URL.detail(jobId).hidden, {
		method: "PUT",
		body: { hidden },
		token,
		// The card leaving the list — or coming back — is the feedback. A toast
		// per tap on top of the undo snackbar is two notices for one action.
		silentMessage: true,
	});
	return res.ok;
}
/**
 * Turns auto-apply on or off for a job the worker is on. The server refuses to
 * turn it on for anyone who is not (403); off always works.
 *
 * Answers whether it took, like `setHidden`, so the switch has something to
 * roll back on. Silent: the switch flipping — or snapping back — is the
 * feedback, and the screen says why when it does not stick.
 */
async function setAutoApply({
	token,
	jobId,
	enabled,
}: JobApiTypes["setAutoApply"]["payload"]) {
	const res = await api.fetch(JOB_URL.detail(jobId).autoApply, {
		method: "PUT",
		body: { enabled },
		token,
		silentMessage: true,
	});
	return res.ok;
}
async function getShiftsForJobSearch({
	jobId,
	...params
}: JobApiTypes["getShiftsForJobSearch"]["payload"]) {
	const cleanParams: Record<string, string | number | string[]> = {};
	for (const [key, val] of Object.entries(params)) {
		if (typeof val === "boolean") cleanParams[key] = String(val);
		else if (typeof val === "string" || typeof val === "number")
			cleanParams[key] = val;
		else if (Array.isArray(val)) cleanParams[key] = val;
	}
	return parseData(
		shiftItemDataSchema,
		await api.fetchJson(JOB_URL.search.detail(jobId).shifts, {
			method: "GET",
			params: cleanParams,
		}),
	);
}

async function getWorkerShifts({
	jobId,
	token,
	...params
}: JobApiTypes["getWorkerShifts"]["payload"]) {
	const cleanParams: Record<string, string | number | string[]> = {};
	for (const [key, val] of Object.entries(params)) {
		if (typeof val === "boolean") cleanParams[key] = String(val);
		else if (typeof val === "string" || typeof val === "number")
			cleanParams[key] = val;
		else if (Array.isArray(val)) cleanParams[key] = val;
	}
	return parseData(
		PaginatedWorkerShiftsSchema,
		await api.fetchJson(JOB_URL.detail(jobId).workerShifts, {
			method: "GET",
			token,
			params: cleanParams,
		}),
	);
}

async function getWorkers({
	token,
	jobId,
}: JobApiTypes["getWorkers"]["payload"]) {
	return parseData(
		z.array(JobWorkerSchema),
		await api.fetchJson(JOB_URL.detail(jobId).workers.route, {
			method: "GET",
			token,
		}),
	);
}
async function getWorkerDetail({
	token,
	jobId,
	workerId,
}: JobApiTypes["getWorkerDetail"]["payload"]) {
	return parseData(
		JobWorkerSchema.required({ detail: true }),
		await api.fetchJson(JOB_URL.detail(jobId).workers.detail(workerId).route, {
			method: "GET",
			token,
		}),
	);
}
/**
 * The employer's full dossier on one worker: identity, payout, reviews, work
 * history, form answers, groups and custom fields, in one call.
 *
 * Several joins deep — open it with the profile screen, never from a list. A
 * `403` here means the job is not this employer's, not a stale session, so it
 * must not trigger a re-login.
 */
async function getWorkerProfile({
	token,
	jobId,
	workerId,
	shiftId,
}: JobApiTypes["getWorkerProfile"]["payload"]) {
	return parseData(
		WorkerProfileEmployerSchema,
		await api.fetchJson(
			JOB_URL.detail(jobId).workers.detail(workerId).profile,
			{
				method: "GET",
				token,
				params: shiftId ? { shiftId } : undefined,
			},
		),
	);
}
async function getShiftListForEmployer({
	jobId,
	token,
	...params
}: JobApiTypes["getShiftListForEmpployer"]["payload"]) {
	return parseData(
		ShiftListEmployerSchema,
		await api.fetchJson(JOB_URL.detail(jobId).shifts, {
			method: "GET",
			token,
			params,
		}),
	);
}
async function getShiftListFormatedForEmployer({
	jobId,
	token,
	...params
}: JobApiTypes["getShiftListForEmpployer"]["payload"]) {
	return parseData(
		ShiftListEmployerPageSchema,
		await api.fetchJson(JOB_URL.detail(jobId).shiftsFormated, {
			method: "GET",
			token,
			params,
		}),
	);
}
/**
 * The body of an answer the server agreed to. A refusal throws instead — its
 * reason is already on screen as a toast. Without this a refusal's own JSON
 * body read as a success: a release build, where `parseData` falls back to the
 * raw data, handed `{ message }` back as the saved job.
 */
async function okJson(res: Response) {
	// Banned, restricted, or the seller commitment missing: already explained,
	// so callers can tell it apart and not add a "could not save" of their own.
	if (!res.ok && wasHandledGlobally(res))
		throw new HandledRefusalError(res.status);
	if (!res.ok) throw new Error(`job request refused: ${res.status}`);
	return await res.json();
}
/**
 * Creates a job, or saves an existing one. Throws when the server refuses.
 *
 * No token argument: `requiresAuth` sends the session's own, and waits for it
 * on a cold start.
 */
async function upsert({ ...body }: JobApiTypes["upsert"]["payload"]) {
	return parseData(
		JobSchema,
		await okJson(
			await api.fetch(JOB_URL.route, {
				method: "PUT",
				body,
				requiresAuth: true,
			}),
		),
	);
}

async function deleteImage({
	token,
	id,
}: JobApiTypes["deleteImage"]["payload"]) {
	await api.fetch(JOB_URL.detail(id).images, { method: "DELETE", token });
}
async function postImage({
	token,
	id,
	image,
}: JobApiTypes["postImage"]["payload"]) {
	const fileType = image.mimeType || "image/jpeg";
	const { uploadUrl, ...data } = parseData(
		ImageResponseSchema,
		await api.fetchJson(JOB_URL.detail(id).images, {
			method: "POST",
			token,
			body: { mime: fileType },
		}),
	);
	await FileService.upload({ file: image.uri, url: uploadUrl, type: fileType });
	return data;
}
/** Saves the order the job's pictures show in; `ids` are the saved images' ids. */
async function reorderImages({
	token,
	id,
	ids,
}: {
	token: string;
	id: string;
	ids: string[];
}) {
	await api.fetch(`${JOB_URL.detail(id).images}/order`, {
		method: "PUT",
		token,
		body: { ids },
	});
}
async function upsertCategories({
	token,
	id,
	categories,
}: JobApiTypes["upsertCategories"]["payload"]) {
	return parseData(
		CategorySchema.array(),
		await okJson(
			await api.fetch(JOB_URL.detail(id).categories, {
				method: "PUT",
				body: categories,
				token,
			}),
		),
	);
}

const JobApi = {
	getShiftListForEmployer,
	getWorkers,
	upsert,
	deleteImage,
	postImage,
	reorderImages,
	upsertCategories,
	getShiftListFormatedForEmployer,
	getWorkerDetail,
	getWorkerProfile,
	getDetail,
	search,
	getListEmployer,
	getPendingWorkers,
	delete: deleteJob,
	restore: restoreJob,
	duplicate: duplicateJob,
	purge: purgeJob,
	purgeAll: purgeAllJobs,
	getShiftsForJobSearch,
	getWorkerShifts,
	getCheckHasPendingShiftWorker,
	apply,
	leave,
	setHidden,
	setAutoApply,
} as const;
export default JobApi;
