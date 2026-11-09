import { z } from "zod";

export const BankSchema = z.object({
	name: z.string(),
	shortName: z.string(),
	logo: z.string(),
	bin: z.string(),
	code: z.string(),
});
