import z from "zod";

export const BankAccountSchema = z.object({
	id: z.string(),
	userId: z.string(),
	number: z.string(),
	bankBin: z.string(),
});
export type BankAccountType = z.infer<typeof BankAccountSchema>;
