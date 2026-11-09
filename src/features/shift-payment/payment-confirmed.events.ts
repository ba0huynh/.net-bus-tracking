import Toast from "react-native-toast-message";
import * as z from "zod";
import { refreshPendingPayments } from "@/features/shift/api/pending-payment.keys";
import i18n from "@/i18n";
import { refreshShiftPayments } from "./shift-payment.keys";

/**
 * A worker confirmed they were paid for a shift — cash, or a transfer the
 * employer never marked. The server has already marked it paid, so it is out
 * of the awaiting-payment list; the employer's copy of that list is stale.
 */
export const PaymentConfirmedEventSchema = z.object({
	shiftId: z.string(),
	userId: z.string(),
	userName: z.string().catch(""),
	jobTitle: z.string().nullish(),
	amount: z.coerce.number().catch(0),
});

/**
 * True only while the employer is looking at the awaiting-payment tab: set on
 * focus, cleared on blur or when another tab is picked.
 *
 * It decides the banner and nothing else. The lists themselves are re-read
 * through the query cache whichever screen is open.
 */
let isPaymentsTabVisible = false;

export function setPaymentsTabVisible(visible: boolean) {
	isPaymentsTabVisible = visible;
}

const number = (n: number) => Math.round(n).toLocaleString("vi-VN");

/**
 * A re-read of the cached payment lists, and a banner — the banner only when
 * the payment tab is on screen. No notification.
 */
export function handlePaymentConfirmed(data: unknown) {
	const parsed = PaymentConfirmedEventSchema.safeParse(data);
	if (!parsed.success) return;
	const { shiftId, userName, jobTitle, amount } = parsed.data;

	// The cached copies are stale whichever screen is open: the one worker's
	// unpaid shifts and the shift's own pay-out list are re-read if on screen,
	// and otherwise when next shown.
	refreshPendingPayments();
	refreshShiftPayments(shiftId);

	if (!isPaymentsTabVisible) return;

	Toast.show({
		type: "info",
		text1: i18n.t("view:shiftPayments.workerConfirmedTitle", {
			name: userName,
		}),
		text2: i18n.t("view:shiftPayments.workerConfirmedBody", {
			amount: number(amount),
			job: jobTitle || i18n.t("view:shiftPayments.untitledJob"),
		}),
		visibilityTime: 5000,
	});
}
