import z from "zod";

/**
 * What a custom field asks for — mirrors the server's JobFieldTypes.
 *
 * `text` is the default and what every field was before uploads existed, so an
 * older payload with no type still parses as text.
 */
export const JobFieldTypes = {
	Text: "text",
	Image: "image",
	Video: "video",
	/** A PDF document — a CV, a certificate. */
	Pdf: "pdf",
} as const;

export type JobFieldType = (typeof JobFieldTypes)[keyof typeof JobFieldTypes];

/** `.catch` so a type this build does not know about degrades to a text box. */
export const JobFieldTypeSchema = z
	.enum(JobFieldTypes)
	.default(JobFieldTypes.Text)
	.catch(JobFieldTypes.Text);

export const isUploadField = (type: JobFieldType) =>
	type === JobFieldTypes.Image ||
	type === JobFieldTypes.Video ||
	type === JobFieldTypes.Pdf;

/**
 * The two halves of an upload answer, as every endpoint returns them.
 *
 * `keys` is what is stored and what a write sends back; `files` is the same
 * list resolved to urls for rendering. Both are null for a text field.
 */
export const UploadAnswerSchema = {
	keys: z.array(z.string()).nullish(),
	files: z.array(z.string()).nullish(),
};
