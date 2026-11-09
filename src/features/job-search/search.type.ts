import * as z from "zod";
import { JobSchema } from "@/entities/job.entity";
import { PlaceSchema } from "@/entities/place.entity";
import { ShiftSchema } from "@/entities/shift.entity";
import { UserSchema } from "@/entities/user.entity";

export const JobSearchPlaceSchema = PlaceSchema.pick({
	name: true,
	address: true,
}).extend({
	// The place's pin, for "open in maps". Optional so an older server parses.
	latitude: z.number().nullish(),
	longitude: z.number().nullish(),
});

export const JobSearchSchema = JobSchema.pick({
	title: true,
	contactNumber: true,
	description: true,
	id: true,
	requiresIdentityVerification: true,
	requiresIdVisibilityConsent: true,
}).extend({
	minimumPayment: z.number().nullable(),
	maximumPayment: z.number().nullable(),
	employer: UserSchema.pick({
		name: true,
		username: true,
		image: true,
		id: true,
		idVerificationStatus: true,
		allowDirectMessages: true,
	}),
	place: z
		.union([JobSearchPlaceSchema, z.array(JobSearchPlaceSchema)])
		.nullable()
		.optional(),
	places: z.array(JobSearchPlaceSchema).optional(),
	images: z.array(z.string()),
	shifts: z.array(
		ShiftSchema.pick({ startTime: true, id: true, isUrgent: true }),
	),
	// How many shifts match in all; `shifts` is cut at 20. Optional so an older
	// server still parses.
	shiftsTotal: z.number().optional(),
	// One start time per day with shifts over the next week, for the week strip.
	shiftDays: z.array(z.string()).optional(),
});

export type JobSearchType = z.infer<typeof JobSearchSchema>;
