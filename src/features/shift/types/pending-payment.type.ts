import z from "zod";

/** One finished shift a worker has not been paid for yet. */
export const pendingPaymentShiftSchema = z.object({
	shiftId: z.string(),
	jobId: z.string(),
	jobTitle: z.string().nullish(),
	startTime: z.string(),
	endTime: z.string(),
	/** Their share of the shift's amount, or the shift's amount; 0 if neither is set. */
	owedAmount: z.number(),
	remainingAmount: z.number(),
	paymentStatus: z.string(),
	hasMultiplePlaces: z.boolean().nullish(),
	place: z
		.object({
			id: z.string(),
			name: z.string().nullish(),
			address: z.string().nullish(),
		})
		.nullish(),
});

/** A worker the employer still owes, with every unpaid shift and the sum. */
export const pendingPaymentWorkerSchema = z.object({
	user: z.object({
		id: z.string(),
		name: z.string(),
		username: z.string(),
		image: z.string().nullish(),
	}),
	shifts: z.array(pendingPaymentShiftSchema),
	/** Where to send it — null when they have not added an account. */
	bankAccount: z
		.object({
			id: z.string(),
			number: z.string(),
			bank: z.object({
				bin: z.string(),
				code: z.string().nullish(),
				shortName: z.string().nullish(),
				name: z.string().nullish(),
				logo: z.string().nullish(),
			}),
		})
		.nullish(),
	totals: z.object({ owedAmount: z.number(), remainingAmount: z.number() }),
});

export const pendingPaymentListSchema = z.object({
	workers: z.array(pendingPaymentWorkerSchema),
	/** Everything still owed, across every worker. */
	totalRemaining: z.number(),
});

const bankAccountSchema = pendingPaymentWorkerSchema.shape.bankAccount;

/**
 * Everything one worker is owed, as a single payment. `shiftIds` is the list
 * the total covers — confirmation sends it back, so a shift that finished
 * while the QR was open is not swept in.
 */
export const payAllPreparedSchema = z.object({
	user: pendingPaymentWorkerSchema.shape.user,
	bankAccount: bankAccountSchema,
	shiftIds: z.array(z.string()),
	totalAmount: z.number(),
});

/** What the confirmation settled, and what it could not. */
export const payAllResultSchema = z.object({
	paidShiftIds: z.array(z.string()),
	skippedShiftIds: z.array(z.string()),
	paidAmount: z.number(),
});

export type PayAllPreparedType = z.infer<typeof payAllPreparedSchema>;
export type PayAllResultType = z.infer<typeof payAllResultSchema>;
export type PendingPaymentShiftType = z.infer<typeof pendingPaymentShiftSchema>;
export type PendingPaymentWorkerType = z.infer<
	typeof pendingPaymentWorkerSchema
>;
export type PendingPaymentListType = z.infer<typeof pendingPaymentListSchema>;
