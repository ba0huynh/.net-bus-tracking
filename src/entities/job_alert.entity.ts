import * as z from "zod";

export const JobAlertSchema = z.object({
	userId: z.string(),
	/** Null until the worker picks a place: every account starts with an alert. */
	location: z
		.object({
			latitude: z.number(),
			longitude: z.number(),
		})
		.nullable(),
	radius: z.number(),
	minimumPaymentAmount: z.number().nullable(),
	minimumPaymentHourly: z.number().nullable(),
	alwaysAvailable: z.boolean(),
});

export type JobAlertType = z.infer<typeof JobAlertSchema>;
