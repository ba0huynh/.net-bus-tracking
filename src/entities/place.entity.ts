import * as z from "zod";

export const PlaceSchema = z.object({
	id: z.string(),
	address: z.string(),
	userId: z.string(),
	name: z.string().nullable(),
	location: z.object({
		latitude: z.number(),
		longitude: z.number(),
	}),
});

export type PlaceType = z.infer<typeof PlaceSchema>;
