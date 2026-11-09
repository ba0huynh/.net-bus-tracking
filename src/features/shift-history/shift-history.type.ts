import z from "zod";
import { ShiftPaymentStatusTypes } from "@/features/shift-payment/shift-payment.type";

/** One finished shift the worker was on, and how it was paid. */
export const shiftHistoryItemSchema = z.object({
	shiftId: z.string(),
	/** `cancelled` when the employer called it off; nothing is owed then. */
	shiftStatus: z.string().nullish(),
	startTime: z.string(),
	endTime: z.string(),
	jobId: z.string(),
	jobTitle: z.string().nullish(),
	/** The organisation's name for an organisation's job, the poster's otherwise. */
	employerName: z.string().nullish(),
	/** What the shift paid them; 0 when no amount was ever set. */
	owed: z.number(),
	paymentStatus: z
		.enum(ShiftPaymentStatusTypes)
		.catch(ShiftPaymentStatusTypes.Unpaid),
});
export type ShiftHistoryItemType = z.infer<typeof shiftHistoryItemSchema>;

export const shiftHistoryPageSchema = z.object({
	shifts: z.array(shiftHistoryItemSchema),
	hasMore: z.boolean(),
});

/** "All" is no filter at all, so it is not a status the server knows. */
export const HistoryPaymentFilters = {
	All: "all",
	Unpaid: ShiftPaymentStatusTypes.Unpaid,
	Paid: ShiftPaymentStatusTypes.Paid,
} as const;
export type HistoryPaymentFilter =
	(typeof HistoryPaymentFilters)[keyof typeof HistoryPaymentFilters];
