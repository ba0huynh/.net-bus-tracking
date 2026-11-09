import * as z from "zod";
import { JobSchema } from "@/entities/job.entity";
import { PlaceSchema } from "@/entities/place.entity";

export const JobEmployerPlaceSchema = PlaceSchema.pick({ name: true });

export const JobItemEmployerSchema = JobSchema.pick({
	title: true,
	description: true,
	id: true,
	organizationId: true,
	moderationStatus: true,
	moderationNote: true,
}).extend({
	place: z
		.union([JobEmployerPlaceSchema, z.array(JobEmployerPlaceSchema)])
		.nullable()
		.optional(),
	places: z.array(JobEmployerPlaceSchema).optional(),
	/**
	 * Public or staff only, for the icon on the card. Optional: a server that
	 * predates it does not send it, and the card then shows no icon.
	 */
	visibility: JobSchema.shape.visibility.optional(),
	/**
	 * Whether a live shift that has not started is left. Optional for the same
	 * reason: only an explicit `false` shows the "no more shifts" icon.
	 */
	hasUpcomingShifts: z.boolean().optional(),
	hasPendingWorkers: z.boolean(),
	hasPendingShiftWorkers: z.boolean(),
	// Only on the bin's list: when it was deleted, and when it goes for good.
	deletedAt: z.string().nullish(),
	purgeAt: z.string().nullish(),
	/** Who deleted it. Absent when it was the viewer, or not recorded. */
	deletedBy: z.object({ id: z.string(), name: z.string() }).nullish(),
	/** Whether this person may bring it back: only the job's owner can. */
	canRestore: z.boolean().nullish(),
	/** Whether this person may delete it for good right now: the organization's owner. */
	canPurge: z.boolean().nullish(),
});

export type JobItemEmployerType = z.infer<typeof JobItemEmployerSchema>;
