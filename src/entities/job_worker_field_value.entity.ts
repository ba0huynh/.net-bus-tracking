import { z } from "zod";

export const JobWorkerFieldValueSchema = z.object({
	id: z.string(),
	fieldId: z.string(),
	value: z.string().nullable(),
	workerId: z.string(),
	jobId: z.string(),
});
