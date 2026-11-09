import z from "zod";
import { PlaceSchema } from "@/entities/place.entity";
import { ShiftSchema } from "@/entities/shift.entity";

export const ShiftListEmployerSchema = z.array(
	ShiftSchema.pick({
		startTime: true,
		endTime: true,
		recurrenceId: true,
		// approvalRequired: true,
		jobId: true,
		numberOfWorkers: true,
		// visibility: true,
		paymentAmount: true,
		maxPaymentAmount: true,
		notes: true,
		id: true,
		status: true,
		jobPlaceId: true,
	}).extend({
		hasPendingWorker: z.boolean(),
		place: PlaceSchema.partial({ userId: true, location: true }).nullish(),
	}),
);
export type ShiftListEmployerFormatedType = z.infer<
	typeof ShiftListEmployerFormatedSchema
>;
export const ShiftListEmployerFormatedSchema = z.record(
	z.string(),
	ShiftListEmployerSchema,
);
export const ShiftListEmployerPageSchema = z.object({
	shifts: ShiftListEmployerFormatedSchema,
	hasMore: z.boolean(),
	nextOffset: z.number().nullable(),
});
export type ShiftListEmployerPageType = z.infer<
	typeof ShiftListEmployerPageSchema
>;
export type ShiftListEmployerType = Omit<
	z.infer<typeof ShiftListEmployerSchema.element>,
	"pendingWorkers"
>[];
/** Where the shift stands as a whole — the filter in the list screen. */
export const ShiftStatusTypes = {
	InProgress: "in_progress",
	Finished: "finished",
	Cancelled: "cancelled",
} as const;
export type ShiftStatusType =
	(typeof ShiftStatusTypes)[keyof typeof ShiftStatusTypes];

export const ShiftStatuses = {
	Past: "past",
	Active: "active",
	Upcoming: "upcoming",
} as const;

export type ShiftStatus = (typeof ShiftStatuses)[keyof typeof ShiftStatuses];
