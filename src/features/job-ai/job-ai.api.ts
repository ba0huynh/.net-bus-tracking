import type { ImagePickerAsset } from "expo-image-picker";
import * as z from "zod";
import { plainTextToDescription } from "@/common/functions/job-description";
import { VisibilityTypes } from "@/common/types/entity.type";
import type { RecurrenceRule } from "@/common/types/recurence.type";
import API_ROUTES from "@/constants/route";
import type { JobType } from "@/entities/job.entity";
import { useCategoryStore } from "@/features/category/category.store";
import JobApi from "@/features/job/api/job.api";
import PlaceApi from "@/features/place/api/place.api";
import ShiftApi from "@/features/shift/api/shift.api";
import FileService from "@/services/File";
import api from "@/utils/api";
import {
	DEFAULT_JOB_AI_SETTINGS,
	type JobAiAttachment,
	type JobAiDraft,
	type JobAiInput,
} from "./job-ai.type";

/**
 * The AI job assistant's calls.
 *
 * `analyze` uploads the files and asks `POST /job-ai/analyze` (Gemini) for a
 * draft; nothing is saved. `create` posts a reviewed draft through the same
 * place, job, image and shift endpoints the forms use, so a job made this way
 * is no different from one made by hand.
 */

/** A refusal from the server, with its status so the screen can say why. */
export class JobAiError extends Error {
	constructor(public status: number) {
		super(`AI job assistant request failed (HTTP ${status})`);
	}
}

const LocationSchema = z.object({
	latitude: z.number(),
	longitude: z.number(),
});
const DAYS = [
	"monday",
	"tuesday",
	"wednesday",
	"thursday",
	"friday",
	"saturday",
	"sunday",
] as const;
const RecurrenceRuleSchema = z.object({
	frequency: z.enum(["daily", "weekly", "monthly"]),
	interval: z.number(),
	byDay: z.array(z.enum(DAYS)),
	weekAnchor: z.enum(DAYS),
	end: z.object({
		type: z.enum(["never", "count", "until"]),
		count: z.number(),
		until: z.string(),
	}),
});
const DraftSchema = z.object({
	title: z.string(),
	description: z.string(),
	contactNumber: z.string().nullable(),
	places: z.array(
		z.object({
			id: z.string(),
			name: z.string().nullable(),
			address: z.string(),
			placeId: z.string().nullable().optional(),
			location: LocationSchema.nullable().optional(),
		}),
	),
	shifts: z.array(
		z.object({
			id: z.string(),
			date: z.string(),
			startTime: z.string(),
			endTime: z.string(),
			paymentAmount: z.number().nullable(),
			maxPaymentAmount: z.number().nullable(),
			numberOfWorkers: z.number().nullable(),
			notes: z.string().nullable(),
			// Optional: a server from before urgent shifts sends none.
			isUrgent: z.boolean().optional().default(false),
			placeIds: z.array(z.string()),
			// Optional: a server from before repeating shifts sends none.
			recurrenceRule: RecurrenceRuleSchema.nullable().optional().default(null),
		}),
	),
	categoryIds: z.array(z.string()).optional().default([]),
	imageAttachmentIds: z.array(z.string()),
	warnings: z.array(z.string()),
});

const randomPart = () => Math.random().toString(36).slice(2, 10);

/** Sends one file to storage under the caller's assistant folder. */
async function upload(
	file: JobAiAttachment,
	{ userId, token }: { userId: string; token: string },
) {
	const key = `users/${userId}/job-ai/${Date.now()}-${randomPart()}`;
	const result =
		file.kind === "pdf"
			? await FileService.uploadFile({
					key,
					uri: file.uri,
					mimeType: "application/pdf",
					token,
				})
			: await FileService.uploadImage({
					key,
					token,
					image: {
						uri: file.uri,
						mimeType: file.mimeType ?? undefined,
					} as ImagePickerAsset,
				});
	if (!result.ok) throw new JobAiError(result.status);
	return key;
}

async function analyze({
	text,
	attachments,
	token,
	userId,
	language,
}: JobAiInput & {
	token: string;
	userId: string;
	language: "vi" | "en";
}) {
	// In order, one at a time: a phone uploading ten photos at once is slow
	// and memory hungry, and a failure is easier to report.
	const sent: {
		id: string;
		key: string;
		kind: "image" | "pdf";
		name?: string;
	}[] = [];
	for (const file of attachments)
		sent.push({
			id: file.id,
			key: await upload(file, { userId, token }),
			kind: file.kind,
			name: file.name,
		});

	const response = await api.fetch(API_ROUTES.jobAi.analyze, {
		method: "POST",
		token,
		body: { text, attachments: sent, language },
		// The screen says why it failed in the user's language.
		silentMessage: true,
		// The model takes 30–70 s; the server gives up at about 95.
		timeoutMs: 120_000,
	});
	if (!response.ok) throw new JobAiError(response.status);
	const { categoryIds, ...parsed } = DraftSchema.parse(await response.json());

	// What a post cannot tell starts where the job form starts: the form's
	// defaults for the switches. The job starts public; an unverified employer
	// is told on the review screen that it will not show in public search.
	const known = useCategoryStore.getState().categories;
	return {
		...(parsed as Omit<
			JobAiDraft,
			"visibility" | "categories" | "settings" | "shifts"
		>),
		visibility: VisibilityTypes.Public,
		categories: categoryIds.flatMap(
			(id) => known.find((c) => c.id === id) ?? [],
		),
		settings: { ...DEFAULT_JOB_AI_SETTINGS },
		shifts: parsed.shifts.map((shift) => ({
			...shift,
			approvalRequired: true,
		})),
	} as JobAiDraft;
}

/** `YYYY-MM-DD` + `HH:mm` as a local time. */
const at = (date: string, time: string) => new Date(`${date}T${time}:00`);

/**
 * Posts a reviewed draft: new places first (a job points at saved places),
 * then the job, its pictures, and its shifts — the same steps and endpoints as
 * the job form followed by the shift form.
 */
async function create({
	draft,
	attachments,
	token,
}: {
	draft: JobAiDraft;
	attachments: JobAiAttachment[];
	token: string;
}): Promise<{
	jobId: string;
	skippedPlaces: number;
	moderationStatus: JobType["moderationStatus"];
}> {
	// 1. Places: a saved one as it is, a new one saved now. A new place whose
	// address was not found has no coordinate and cannot be saved.
	const savedIdOf = new Map<string, string>();
	let skippedPlaces = 0;
	for (const place of draft.places) {
		if (place.placeId) {
			savedIdOf.set(place.id, place.placeId);
			continue;
		}
		if (!place.location) {
			skippedPlaces++;
			continue;
		}
		const saved = await PlaceApi.upsert({
			token,
			name: place.name ?? undefined,
			address: place.address,
			location: place.location,
		});
		savedIdOf.set(place.id, saved.id);
	}

	// 2. The job.
	const job = await JobApi.upsert({
		title: draft.title.trim(),
		description: plainTextToDescription(draft.description),
		contactNumber: draft.contactNumber ?? undefined,
		visibility: draft.visibility,
		...draft.settings,
		placeIds: Array.from(new Set(savedIdOf.values())),
	});

	// Categories, as the job edit screen saves them.
	if (draft.categories.length > 0)
		await JobApi.upsertCategories({
			token,
			id: job.id,
			categories: draft.categories.map((c) => c.id),
		});

	// 3. Its pictures, from the files picked on this device.
	for (const id of draft.imageAttachmentIds) {
		const file = attachments.find((a) => a.id === id && a.kind === "image");
		if (!file) continue;
		await JobApi.postImage({
			token,
			id: job.id,
			image: {
				uri: file.uri,
				mimeType: file.mimeType ?? undefined,
			} as ImagePickerAsset,
		});
	}

	// 4. Shifts point at the job's own place links, not at the places: read
	// them back now that the job has them.
	if (draft.shifts.length > 0) {
		const detail = await JobApi.getDetail.employer({ token, id: job.id });
		const links =
			(detail.places as unknown as
				| { id: string; placeId?: string }[]
				| undefined) ?? [];
		const linkOf = new Map(links.map((l) => [l.placeId ?? l.id, l.id]));
		const allLinks = links.map((l) => l.id);

		const byDate = new Map<string, JobAiDraft["shifts"]>();
		for (const shift of draft.shifts)
			byDate.set(shift.date, [...(byDate.get(shift.date) ?? []), shift]);

		for (const [date, shifts] of byDate) {
			await ShiftApi.create({
				token,
				jobId: job.id,
				date: at(date, "00:00"),
				shifts: shifts.flatMap((shift) => {
					const start = at(shift.date, shift.startTime);
					const end = at(shift.date, shift.endTime);
					// An end at or before the start runs past midnight.
					if (end <= start) end.setDate(end.getDate() + 1);
					const named = shift.placeIds
						.map((id) => savedIdOf.get(id))
						.map((placeId) => (placeId ? linkOf.get(placeId) : undefined))
						.filter((id): id is string => !!id);
					// No place named means every place, as on the shift form.
					const targets = named.length > 0 ? named : allLinks;
					return (targets.length > 0 ? targets : [null]).map((jobPlaceId) => ({
						startTime: start.toISOString(),
						endTime: end.toISOString(),
						paymentAmount: shift.paymentAmount ?? undefined,
						maxPaymentAmount: shift.maxPaymentAmount ?? undefined,
						numberOfWorkers: shift.numberOfWorkers ?? undefined,
						notes: shift.notes ?? undefined,
						approvalRequired: shift.approvalRequired,
						isUrgent: shift.isUrgent,
						jobPlaceId,
						// The same rule the shift form sends: the server makes the
						// series and its cron keeps extending it.
						recurrenceRule: (shift.recurrenceRule ?? undefined) as unknown as
							| RecurrenceRule
							| undefined,
					}));
				}),
			});
		}
	}

	return {
		jobId: job.id,
		skippedPlaces,
		moderationStatus: job.moderationStatus,
	};
}

const JobAiApi = { analyze, create } as const;
export default JobAiApi;
