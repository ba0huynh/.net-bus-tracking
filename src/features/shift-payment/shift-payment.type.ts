import * as z from "zod";

/**
 * Where a worker stands on being paid for one shift.
 *
 * Stored server-side, not derived on read: an employer can mark someone `Paid`
 * after agreeing a different figure or settling part of it in cash. Trust this
 * over comparing the numbers — a `Paid` worker with a non-zero remainder is the
 * employer saying that worker is done, not a bug.
 */
export const ShiftPaymentStatusTypes = {
	Unpaid: "unpaid",
	Paid: "paid",
} as const;
export type ShiftPaymentStatusType =
	(typeof ShiftPaymentStatusTypes)[keyof typeof ShiftPaymentStatusTypes];

/** All figures are plain integer VND — no decimals, no currency string. */
const PaymentSchema = z.object({
	/** The shift's `paymentAmount`; what one worker is owed by default. */
	defaultAmount: z.number(),
	/** Cumulative — what has actually been sent for this shift. */
	transferredAmount: z.number(),
	/** `defaultAmount − transferredAmount`, floored at 0. */
	remainingAmount: z.number(),
	paymentStatus: z
		.enum(ShiftPaymentStatusTypes)
		.catch(ShiftPaymentStatusTypes.Unpaid),
});

const BankAccountSchema = z.object({
	id: z.string(),
	number: z.string(),
	bank: z.object({
		/** The acquirer id VietQR keys on. */
		bin: z.string(),
		code: z.string().nullish(),
		shortName: z.string().nullish(),
		name: z.string().nullish(),
		logo: z.string().nullish(),
	}),
});

export const ShiftPaymentWorkerSchema = z.object({
	user: z.object({
		id: z.string(),
		name: z.string(),
		username: z.string(),
		image: z.string().nullish(),
	}),
	status: z.string(),
	payment: PaymentSchema,
	/**
	 * Null when the worker has set no default account. They still belong in the
	 * list — hiding them hides who the employer still owes — but there is nothing
	 * to build a QR from.
	 */
	bankAccount: BankAccountSchema.nullish(),
});

export const ShiftPaymentsSchema = z.object({
	shift: z.object({
		id: z.string(),
		title: z.string().nullish(),
		startTime: z.string(),
		endTime: z.string(),
		paymentAmount: z.number().nullish(),
		jobId: z.string().nullish(),
		jobTitle: z.string().nullish(),
	}),
	workers: z.array(ShiftPaymentWorkerSchema),
	totals: z.object({
		workers: z.number(),
		defaultAmount: z.number(),
		transferredAmount: z.number(),
		remainingAmount: z.number(),
	}),
});

export type ShiftPaymentsType = z.infer<typeof ShiftPaymentsSchema>;
export type ShiftPaymentWorkerType = z.infer<typeof ShiftPaymentWorkerSchema>;
export type ShiftPaymentType = z.infer<typeof PaymentSchema>;

/** `POST /shifts/:id/payments` — what the worker was paid, not a delta. */
export type RecordPaymentPayload = {
	userId: string;
	/** Becomes their payment amount. 0 keeps whatever is on file. */
	amount: number;
	/** Defaults to paid; `unpaid` takes a payment back. */
	status?: ShiftPaymentStatusType;
	/** Why the amount changed, when it did — sent on to the worker. */
	reason?: string;
};

export type RecordPaymentResponse = {
	userId?: string;
	payment?: ShiftPaymentType;
	error?: string;
	message?: string;
};

/** Codes from `POST /shifts/:id/payments`. */
export const ShiftPaymentErrorCodes = {
	/** Also fires when the worker left after the list was loaded — refetch. */
	WorkerNotOnShift: "worker-not-on-shift",
	NegativeTotal: "negative-total",
} as const;
