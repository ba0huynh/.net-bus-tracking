import { z } from "zod";

export const JobWorkerFormFieldValueSchema = z.object({
	id: z.string(),
	name: z.string(),
	value: z.string(),
	workerId: z.string(),
	jobId: z.string(),
});
