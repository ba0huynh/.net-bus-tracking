import { parseData } from "@/common/functions/parseData";
import API_ROUTES from "@/constants/route";
import {
	type RecordPaymentPayload,
	type RecordPaymentResponse,
	ShiftPaymentsSchema,
} from "@/features/shift-payment/shift-payment.type";
import api from "@/utils/api";

/** Who is owed what on this shift, and where to send it. */
/**
 * `token` is passed in, not left to the auth store: opened cold, the screen
 * has its token from the auth context a moment before the store has it, and
 * asking the store then put up the sign-in screen.
 */
async function getPayments(shiftId: string, token?: string) {
	const res = await api.fetchJson(API_ROUTES.shifts.detail(shiftId).payments, {
		method: "GET",
		token,
		requiresAuth: true,
	});
	// Self-checked as well as parsed: `parseData` only validates in development,
	// and a 403 body would otherwise reach the screen shaped like a payload.
	if (!res || typeof res !== "object" || !("workers" in res)) {
		throw new Error("shift payments: unexpected response");
	}
	return parseData(ShiftPaymentsSchema, res);
}

/**
 * Records a transfer that has **already happened**. The app never moves money.
 *
 * `amount` is what the worker was paid, not an increment: the server stores it
 * as their payment amount and marks them paid (or `status` says otherwise), so
 * sending the same request twice changes nothing.
 */
async function recordPayment(shiftId: string, body: RecordPaymentPayload) {
	return await api.fetchJson<RecordPaymentResponse>(
		API_ROUTES.shifts.detail(shiftId).payments,
		{
			method: "POST",
			body,
			requiresAuth: true,
			// The screen puts the server's message on the sheet itself.
			silentMessage: true,
		},
	);
}

const ShiftPaymentApi = {
	getPayments,
	recordPayment,
} as const;

export default ShiftPaymentApi;
