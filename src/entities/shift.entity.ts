import * as z from "zod";
import type { VisibilityType } from "@/common/types/entity.type";

export const ShiftSchema = z.object({
	id: z.string(),
	workDuration: z.string().nullable(),

	jobId: z.string(),
	startTime: z.string(),
	endTime: z.string(),
	numberOfWorkers: z.number().nullable(),
	/**
	 * Exact payment when maxPaymentAmount is null/undefined, or minimum payment
	 * when maxPaymentAmount is present.
	 */
	paymentAmount: z.number().nullable(),
	/**
	 * Optional maximum payment amount for a shift with a wage range.
	 * When set, `paymentAmount` serves as the minimum payment amount.
	 * When null or undefined, `paymentAmount` is the exact payment amount.
	 */
	maxPaymentAmount: z.number().nullish(),

	approvalRequired: z.boolean(),
	/**
	 * Needs people now: stays in the job search while it runs, not only until
	 * it starts. Defaulted, for a server that predates the column.
	 */
	isUrgent: z.boolean().catch(false),
	/**
	 * What the employer adds about the shift: the tasks, what to bring or wear,
	 * anything the workers should know. Nullish, for a server that predates it.
	 *
	 * It replaces the shift's `title`, which the app no longer sets or shows —
	 * the server still sends it for older app versions, so it is left out here.
	 */
	notes: z.string().nullish(),

	visibility: z.custom<VisibilityType>(),

	/**
	 * Where the shift stands as a whole: in progress until it is finished or
	 * called off. Defaulted, so a server that predates the column reads as
	 * in progress rather than failing every parse.
	 */
	status: z.enum(["in_progress", "finished", "cancelled"]).catch("in_progress"),
	lockTime: z.string().nullable(),
	recurrenceId: z.string().nullable(),
	chatId: z.string().nullable(),
	jobPlaceId: z.string().nullish(),
});


export type ShiftType = z.infer<typeof ShiftSchema>;

/**
 * Resolves the payment amount or range for a shift.
 * When `maxPaymentAmount` is present and exceeds `paymentAmount`, returns a range `{ min, max, isRange: true }`.
 * When `maxPaymentAmount` is null or undefined, `paymentAmount` is treated as the exact payment (`{ exact, isRange: false }`).
 */
export function getShiftPayment(shift: {
	paymentAmount?: number | null;
	maxPaymentAmount?: number | null;
}) {
	const min = shift.paymentAmount ?? null;
	const max = shift.maxPaymentAmount ?? null;
	const isRange = max != null && min != null && max > min;

	return {
		min,
		max: isRange ? max : null,
		exact: !isRange ? min : null,
		isRange,
	};
}
