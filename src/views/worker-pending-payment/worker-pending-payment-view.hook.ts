import { useMutation } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { useAuth } from "@/features/auth/hooks/auth.context";
import useRefetchOnFocus from "@/features/query/refetch-on-focus.hook";
import { refreshPendingPayments } from "@/features/shift/api/pending-payment.keys";
import { useWorkerPendingPayments } from "@/features/shift/api/pending-payment.query";
import type { PendingPaymentShiftType } from "@/features/shift/types/pending-payment.type";
import ShiftPaymentApi from "@/features/shift-payment/shift-payment.api";
import { refreshShiftPayments } from "@/features/shift-payment/shift-payment.keys";
import {
	type RecordPaymentPayload,
	ShiftPaymentErrorCodes,
	type ShiftPaymentStatusType,
	ShiftPaymentStatusTypes,
} from "@/features/shift-payment/shift-payment.type";
import useTranslate from "@/hooks/translate.hook";

/**
 * Everything one worker is still owed on the employer's finished shifts.
 *
 * Re-read on every focus: paying happens on each shift's pay-out screen, and
 * coming back should not still list a shift that was just paid.
 */
export default function useWorkerPendingPaymentView() {
	const { userId } = useLocalSearchParams<{ userId: string }>();
	const { token } = useAuth();
	const pending = useWorkerPendingPayments(userId);
	const { refetch } = pending;
	const [isRefreshing, setIsRefreshing] = useState(false);
	const { t } = useTranslate("view:shiftPayments.");
	// The shift being paid, with the amount typed into the sheet.
	const [payingShift, setPayingShift] =
		useState<PendingPaymentShiftType | null>(null);
	const [amount, setAmount] = useState(0);
	const [sheetError, setSheetError] = useState<string | null>(null);

	// Null once everything is paid: the server leaves out workers with
	// nothing outstanding.
	const worker =
		pending.data?.workers.find((w) => w.user.id === userId) ?? null;

	// `refetch` asks even while the query is still waiting for the session, so
	// the wait is repeated here.
	const load = useCallback(
		async (options?: { cancelRefetch?: boolean }) => {
			if (!token || !userId) return;
			await refetch(options);
		},
		[token, userId, refetch],
	);

	useRefetchOnFocus(load);

	/** Opens the pay sheet on one shift, starting at what is still owed. */
	function openPaySheet(shift: PendingPaymentShiftType) {
		setPayingShift(shift);
		setAmount(shift.remainingAmount);
		setSheetError(null);
	}

	function closePaySheet() {
		setPayingShift(null);
		setAmount(0);
		setSheetError(null);
	}

	const record = useMutation({
		mutationFn: ({
			shiftId,
			...body
		}: RecordPaymentPayload & { shiftId: string }) =>
			ShiftPaymentApi.recordPayment(shiftId, body),
		onSuccess: async (res, { shiftId }) => {
			if (res?.error === ShiftPaymentErrorCodes.WorkerNotOnShift) {
				// They came off the shift since this loaded — a stale screen, not a
				// bad amount, so reload rather than blaming the input.
				closePaySheet();
				await load();
				return;
			}
			if (res?.error || !res?.payment) {
				setSheetError(res?.message ?? t("errors.recordFailed"));
				return;
			}
			closePaySheet();
			// The shift's own pay-out screen shows this payment too.
			refreshShiftPayments(shiftId);
			await refreshPendingPayments();
		},
		onError: () => setSheetError(t("errors.recordFailed")),
	});

	/**
	 * Records what the employer says they paid for this shift. `status` marks
	 * them settled without an amount — paid in cash, or an agreed figure.
	 *
	 * The list is re-read afterwards: paying the last shift takes the worker off
	 * it entirely, which the screen has to reflect.
	 */
	function recordPayment(status?: ShiftPaymentStatusType, reason?: string) {
		if (!payingShift || !userId || record.isPending) return;
		if (amount === 0 && !status) {
			setSheetError(t("errors.amountRequired"));
			return;
		}
		setSheetError(null);
		record.mutate({
			shiftId: payingShift.shiftId,
			userId,
			amount,
			status: status ?? ShiftPaymentStatusTypes.Paid,
			reason,
		});
	}

	async function reload() {
		setIsRefreshing(true);
		try {
			await load();
		} finally {
			setIsRefreshing(false);
		}
	}

	return {
		worker,
		// Loading until the session is there to ask with, not only while asking:
		// opened cold, an empty list would otherwise show first.
		isLoading: !token || pending.isLoading,
		isRefreshing,
		hasFailed: pending.isError,
		reload,
		payingShift,
		amount,
		setAmount,
		isRecording: record.isPending,
		sheetError,
		openPaySheet,
		closePaySheet,
		recordPayment,
	};
}
