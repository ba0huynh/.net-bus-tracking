import { z } from "zod";

export const JobFormFieldSchema = z.object({
	id: z.string(),
	name: z.string(),
	jobId: z.string(),
	required: z.boolean(),
	order: z.string(), // numeric fields in pg are typically returned as strings
	workerFieldId: z.string().nullable(),
});
