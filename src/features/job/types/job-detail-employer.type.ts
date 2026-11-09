import * as z from "zod";
import { CategorySchema } from "@/entities/category.entity";
import { JobSchema } from "@/entities/job.entity";
import { PlaceSchema } from "@/entities/place.entity";

export const EmployerJobPlaceSchema = PlaceSchema.pick({
	id: true,
	address: true,
	location: true,
	name: true,
});

export const JobDetailEmployerSchema = JobSchema.pick({
	title: true,
	id: true,
	approvalRequired: true,
	description: true,
	contactNumber: true,
	visibility: true,
	allowApplication: true,
	requiresIdentityVerification: true,
	requiresIdVisibilityConsent: true,
	requiresCheckIn: true,
	moderationStatus: true,
	moderationNote: true,
}).extend({
	categories: z.array(CategorySchema),
	groupIds: z.array(z.string()),
	images: z.array(z.object({ id: z.string(), url: z.string() })),
	place: z
		.union([EmployerJobPlaceSchema, z.array(EmployerJobPlaceSchema)])
		.nullable()
		.optional(),
	placeId: z.string().nullish(),
	places: z.array(EmployerJobPlaceSchema).optional(),
	jobPlaces: z.array(z.any()).optional(),
	placeIds: z.array(z.string()).optional(),
});
export type JobDetailEmployerType = z.infer<typeof JobDetailEmployerSchema>;
