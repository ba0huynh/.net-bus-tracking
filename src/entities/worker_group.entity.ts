import { z } from "zod";

export const WorkerGroupSchema = z.object({
	id: z.string(),
	name: z.string(),
	userId: z.string().nullable(),
	isAutoVerified: z.boolean(),
});
