import { parseData } from "@/common/functions/parseData";
import API_ROUTES from "@/constants/route";
import type { ShiftPaymentStatusType } from "@/features/shift-payment/shift-payment.type";
import api from "@/utils/api";
import { shiftHistoryPageSchema } from "./shift-history.type";

/**
 * The worker's finished shifts, newest first, one page at a time.
 * `from`/`to` bound when the shift started; either may be left open.
 */
async function getHistory({
	from,
	to,
	paymentStatus,
	page,
}: {
	from?: Date | null;
	to?: Date | null;
	paymentStatus?: ShiftPaymentStatusType;
	page: number;
}) {
	const params: Record<string, string | number> = { page };
	if (from) params.from = from.toISOString();
	if (to) params.to = to.toISOString();
	if (paymentStatus) params.paymentStatus = paymentStatus;
	return parseData(
		shiftHistoryPageSchema,
		await api.fetchJson(API_ROUTES.shifts.history, {
			method: "GET",
			requiresAuth: true,
			params,
		}),
	);
}

/**
 * "I have been paid for this shift" — cash, or a transfer the employer never
 * marked. Settles it on the employer's side too, so they do not pay it again.
 *
 * False when it failed; the server's message is already a toast.
 */
async function confirmPaymentReceived(shiftId: string) {
	const res = await api.fetch(
		API_ROUTES.shifts.detail(shiftId).paymentReceived,
		{ method: "POST", requiresAuth: true },
	);
	return res.ok;
}

const ShiftHistoryApi = { getHistory, confirmPaymentReceived } as const;
export default ShiftHistoryApi;
