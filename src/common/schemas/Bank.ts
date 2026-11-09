import * as z from "zod";

export const Bank = z.object({
	name: z.string(),
	shortName: z.string(),
	logo: z.string(),
	bin: z.string(),
	code: z.string(),
});

export const BankAccount = Bank.extend({
	number: z.string(),
	id: z.string(),
});
