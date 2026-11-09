import z from "zod";

/**
 * A shift that has ended but is still in progress — waiting for the employer
 * to mark it finished.
 */
export const dueShiftSchema = z.object({
	id: z.string(),
	jobId: z.string(),
	jobTitle: z.string().nullish(),
	startTime: z.string(),
	endTime: z.string(),
	/** Workers who held a place on it — approved or confirmed, still on. */
	workerCount: z.number(),
	/** What the shift pays each worker — not a total to divide. */
	paymentAmount: z.number().nullish(),
	maxPaymentAmount: z.number().nullish(),
	hasMultiplePlaces: z.boolean().nullish(),
	place: z
		.object({
			id: z.string(),
			name: z.string().nullish(),
			address: z.string().nullish(),
		})
		.nullish(),
});

/** `total` is counted without the limit, so it can exceed `shifts.length`. */
export const dueShiftListSchema = z.object({
	shifts: z.array(dueShiftSchema),
	total: z.number(),
});

export type DueShiftType = z.infer<typeof dueShiftSchema>;
export type DueShiftListType = z.infer<typeof dueShiftListSchema>;
