import { router } from "expo-router";
import Toast from "react-native-toast-message";
import * as z from "zod";
import useAuthStore from "@/features/auth/hooks/auth.store";
import { refreshNotifications } from "@/features/notification/notification.keys";
import i18n from "@/i18n";

/**
 * A top-up that just landed, as the server sends it — the same payload on the
 * `credit_topup` socket event and in the push's `data`.
 */
export const CreditTopupEventSchema = z.object({
	type: z.literal("credit_topup"),
	/** SePay's id for the transfer; empty when SePay did not send one. */
	transactionId: z.string().catch(""),
	amount: z.coerce.number(),
	/** The balance after this top-up — set, never added, so a repeat is harmless. */
	credits: z.coerce.number(),
});

/** Transfers already announced, so the push and the socket give one banner. */
const announced = new Set<string>();

const number = (n: number) => Math.round(n).toLocaleString("vi-VN");

/**
 * Applies a top-up the moment the app hears about it: the new balance, the
 * notification list and its badge, and one banner.
 *
 * Reached from both the socket (`credit_topup`) and a push that arrives while
 * the app is open — whichever is first. The socket alone would miss a phone
 * whose connection dropped; the push alone would miss the web build, which has
 * none. Everything here is safe to run twice: the balance is set to the
 * server's figure rather than added to, the list is re-read rather than
 * appended to, and the banner is shown once per transfer.
 *
 * Returns false when the payload is not a top-up, so callers can fall through.
 */
export function handleCreditTopup(data: unknown): boolean {
	const parsed = CreditTopupEventSchema.safeParse(data);
	if (!parsed.success) return false;
	const { transactionId, amount, credits } = parsed.data;

	const { auth, patchUser } = useAuthStore.getState();
	patchUser?.({ credits });

	// Re-read rather than built locally: the server has just stored the row, and
	// its id and wording are whatever the server decided.
	if (auth) refreshNotifications();

	if (transactionId) {
		if (announced.has(transactionId)) return true;
		announced.add(transactionId);
	}
	Toast.show({
		type: "success",
		text1: i18n.t("view:creditTopup.bannerTitle"),
		text2: i18n.t("view:creditTopup.bannerBody", {
			amount: number(amount),
			balance: number(credits),
		}),
		visibilityTime: 5000,
		onPress: () => {
			Toast.hide();
			router.push("/credit-topup");
		},
	});
	return true;
}
