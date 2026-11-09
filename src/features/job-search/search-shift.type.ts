import * as z from "zod";
import DateServices from "@/services/date.service";

/**
 * Lives here rather than in search-shift.store so the api layer can parse with
 * it without importing the store — the store calls JobApi, and the two
 * importing each other was a require cycle.
 */
export const shiftItemDataSchema = z.array(
	z.object({
		/**
		 * Optional only to survive a server that answers without it: the row's
		 * hide action is what needs it, and it hides rather than throws when
		 * the id is missing.
		 */
		id: z.string().nullish(),
		/**
		 * Kept as the server sent it. It used to be transformed to a `Date`,
		 * but `parseData` only validates in development — so a release build
		 * held a string typed as a `Date`, and every Date method on it threw.
		 * Callers convert with `DateServices.toDate`, which takes either.
		 */
		startTime: z.string(),
		endTime: z.string(),
		paymentAmount: z.number().nullable(),
		maxPaymentAmount: z.number().nullish(),
		isUrgent: z.boolean().optional(),
		numberOfWorkers: z.number().nullable(),
		currentWorkerCount: z.coerce.number().nullish(),
		jobPlaceId: z.string().nullish(),
		place: z
			.object({
				name: z.string().nullish(),
				address: z.string(),
			})
			.nullish(),
	}),
);

export type ShiftItemData = z.output<typeof shiftItemDataSchema.element>;
