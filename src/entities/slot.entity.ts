import { z } from "zod";

export const SlotSchema = z.object({
	id: z.string(),
	amount: z.number().nullable(),
	title: z.string(),
	shiftId: z.string(),
});

// Type inference
export type SlotType = z.infer<typeof SlotSchema>;
