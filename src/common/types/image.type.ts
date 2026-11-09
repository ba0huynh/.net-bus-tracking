import z from "zod";

export const ImageResponseSchema = z.object({
	uploadUrl: z.string(),
	url: z.string(),
	id: z.string(),
});
export type ImageResponse = z.infer<typeof ImageResponseSchema>;
