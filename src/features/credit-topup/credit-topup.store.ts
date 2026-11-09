import { Platform } from "react-native";
import * as z from "zod";
import { create } from "zustand";

/**
 * Where to transfer to top up credits — the account the SePay webhook listens
 * on. From the `credit_topup_*` business settings, handed over by init.
 */
export const CreditTopupSchema = z.object({
	bank: z.object({
		bin: z.string(),
		shortName: z.string(),
		name: z.string(),
		logo: z.string(),
	}),
	accountNumber: z.string(),
	accountName: z.string().nullable(),
	/**
	 * First word of the transfer content, followed by the user's top-up code —
	 * the webhook finds the user by the digits after it.
	 */
	contentPrefix: z.string(),
});
export type CreditTopup = z.infer<typeof CreditTopupSchema>;

type CreditTopupStore = {
	/** Null until init answers, or when top-up is not set up on the server. */
	creditTopup: CreditTopup | null;
};

export const useCreditTopupStore = create<CreditTopupStore>(() => ({
	creditTopup: null,
}));

/**
 * Top-up by bank transfer is Android and web only.
 *
 * On iOS, credits spent inside the app have to be sold through Apple's in-app
 * purchase, so a bank-transfer screen there would get the app rejected. iOS
 * gets top-up later, through RevenueCat.
 */
export const isCreditTopupPlatform = Platform.OS !== "ios";

/**
 * The transfer content the webhook parses: "<prefix> <topupCode>".
 *
 * The code rather than the user id: a UUID is too long for many banks'
 * content field, and some strip its hyphens.
 */
export function creditTopupContent(prefix: string, topupCode: number) {
	return `${prefix} ${topupCode}`;
}
