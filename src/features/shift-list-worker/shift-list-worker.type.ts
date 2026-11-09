import z from "zod";
import {
	AutoApplyStatusTypes,
	ShiftUserStatusTypes,
} from "@/common/types/entity.type";
import { toDate } from "@/services/date.service";

export const ShiftListWorkerItemSchema = z.object({
	jobId: z.string(),
	title: z.string().nullable(),
	id: z.string(),
	startTime: z.string().transform((val) => toDate(val)),
	endTime: z.string().transform((val) => toDate(val)),
	paymentAmount: z.number().nullable(),
	maxPaymentAmount: z.number().nullish(),
	status: z.enum(ShiftUserStatusTypes),
	/**
	 * Set when auto-apply made this application: `pending` until the worker
	 * accepts it, then `approved`. Null — and null from a server that has not
	 * shipped the field — when they applied themselves.
	 */
	autoApplyStatus: z.enum(AutoApplyStatusTypes).nullish().catch(null),
	slotTitle: z.string().nullable(),
	jobPlaceId: z.string().nullish(),
	place: z
		.object({
			name: z.string().nullish(),
			address: z.string(),
		})
		.nullish(),
	/** The employer's notes on the shift. */
	notes: z.string().nullish(),
	lockTime: z
		.string()
		.transform((val) => toDate(val))
		.nullish(),
	/** The job asks workers to check in and out in the app. False from an older server. */
	requiresCheckIn: z
		.boolean()
		.nullish()
		.transform((v) => !!v),
	/** The worker's first check-in / check-out on this shift; null until made. */
	checkedInAt: z
		.string()
		.nullish()
		.transform((val) => (val ? toDate(val) : null)),
	checkedOutAt: z
		.string()
		.nullish()
		.transform((val) => (val ? toDate(val) : null)),
});

export type ShiftListWorkerItem = z.infer<typeof ShiftListWorkerItemSchema>;
