import { z } from "zod";

export const JobWorkerFieldSchema = z.object({
	id: z.string(),
	name: z.string(),
	jobId: z.string(),
});
