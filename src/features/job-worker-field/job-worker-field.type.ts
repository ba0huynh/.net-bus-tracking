import z from "zod";
import {
	JobFieldTypeSchema,
	UploadAnswerSchema,
} from "@/common/types/job-field.type";

/**
 * An employer's own column on their own workers, defined per job — a staff id,
 * a locker number, a uniform size. See `docs/job-worker-fields.md`.
 *
 * Workers never see these: there is no worker-facing endpoint for them, and the
 * ID-visibility consent rules do not cover them.
 */
export const workerFieldSchema = z.object({
	id: z.string(),
	name: z.string(),
	/** What the worker fills it in with. Older payloads have none — text. */
	type: JobFieldTypeSchema,
	/** Absent from the PUT response, which echoes only `{ id, name, type }`. */
	jobId: z.string().optional(),
});

/**
 * The ids actually removed. Shorter than what was sent when some belong to
 * another employer — those are skipped rather than failing the call, so local
 * state reconciles against this, not against the request.
 */
export const workerFieldDeleteSchema = z.object({
	deleted: z.array(z.string()),
});

/**
 * One worker's answer to one field, as `details-new` returns it — the only
 * endpoint that carries **both** ids. The worker profile's `fields` looks
 * similar but its `id` is the *field* id and there is no value id, which makes
 * it fine to display and impossible to save from.
 */
export const workerFieldValueSchema = z.object({
	name: z.string(),
	/** The field definition. Required on every write. */
	fieldId: z.string(),
	/** The value row. Null until the worker has one — omit it to create. */
	id: z.string().nullable(),
	/** Null is normal: every field is returned whether answered or not. */
	value: z.string().nullable(),
	type: JobFieldTypeSchema,
	...UploadAnswerSchema,
});

export type WorkerFieldType = z.infer<typeof workerFieldSchema>;
export type WorkerFieldValueType = z.infer<typeof workerFieldValueSchema>;
