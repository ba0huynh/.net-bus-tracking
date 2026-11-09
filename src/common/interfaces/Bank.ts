import type * as z from "zod";
import type {
	BankAccount as BankAccountSchema,
	Bank as BankSchema,
} from "@/common/schemas/Bank";

export type Bank = z.output<typeof BankSchema>;

export type BankAccount = z.output<typeof BankAccountSchema>;
