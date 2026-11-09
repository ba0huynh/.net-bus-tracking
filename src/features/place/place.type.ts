import z from "zod";
import { PlaceSchema } from "@/entities/place.entity";

export const PlaceItemSchema = PlaceSchema.pick({
	address: true,
	id: true,
	name: true,
	location: true,
});

/** One place with its images, as returned by `GET /places/:id`. */
export const PlaceDetailSchema = PlaceItemSchema.extend({
	images: z.array(z.object({ id: z.string(), url: z.string() })),
});

export type PlaceItemType = z.infer<typeof PlaceItemSchema>;

export type PlaceDetailType = z.infer<typeof PlaceDetailSchema>;
