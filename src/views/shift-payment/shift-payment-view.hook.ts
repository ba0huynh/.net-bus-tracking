import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import Toast from "react-native-toast-message";
import { useAuth } from "@/features/auth/hooks/auth.context";
import useRefetchOnFocus from "@/features/query/refetch-on-focus.hook";
import { refreshPendingPayments } from "@/features/shift/api/pending-payment.keys";
import ShiftPaymentApi from "@/features/shift-payment/shift-payment.api";
import { shiftPaymentKeys } from "@/features/shift-payment/shift-payment.keys";
import { useShiftPayments } from "@/features/shift-payment/shift-payment.query";
import {
	type RecordPaymentPayload,
	ShiftPaymentErrorCodes,
	type ShiftPaymentStatusType,
	ShiftPaymentStatusTypes,
	type ShiftPaymentsType,
	type ShiftPaymentWorkerType,
} from "@/features/shift-payment/shift-payment.type";
import useTranslate from "@/hooks/translate.hook";

export default function useShiftPaymentView() {
	const { shiftId } = useLocalSearchParams<{ shiftId: string }>();
	const { t } = useTranslate("view:shiftPayments.");
	const { token } = useAuth();
	const queryClient = useQueryClient();

	const payments = useShiftPayments(shiftId);
	const { data, refetch } = payments;
	const [isRefreshing, setIsRefreshing] = useState(false);

	/** The worker whose pay sheet is open. */
	const [payingUserId, setPayingUserId] = useState<string | null>(null);
	const [amount, setAmount] = useState(0);
	const [sheetError, setSheetError] = useState<string | null>(null);

	// `refetch` asks even while the query is still waiting for the session, so
	// the wait is repeated here.
	const load = useCallback(
		async (options?: { cancelRefetch?: boolean }) => {
			if (!shiftId || !token) return;
			await refetch(options);
		},
		[shiftId, token, refetch],
	);

	// On every visit: the roster can change while the employer is off approving
	// someone, and a stale list is what produces `worker-not-on-shift`.
	useRefetchOnFocus(load);

	async function handleRefresh() {
		if (isRefreshing) return;
		setIsRefreshing(true);
		try {
			await load();
		} finally {
			setIsRefreshing(false);
		}
	}

	const payingWorker =
		data?.workers.find((w) => w.user.id === payingUserId) ?? null;

	/** Opens the pay sheet, pre-filled with what is still owed. */
	function openPaySheet(worker: ShiftPaymentWorkerType) {
		setPayingUserId(worker.user.id);
		// Zero when the shift was posted without a figure — the employer types it.
		setAmount(worker.payment.remainingAmount);
		setSheetError(null);
	}

	function closePaySheet() {
		setPayingUserId(null);
		setSheetError(null);
	}

	/** Replaces one worker's payment in place, from the POST response. */
	function applyPayment(
		userId: string,
		payment: ShiftPaymentWorkerType["payment"],
	) {
		queryClient.setQueryData<ShiftPaymentsType>(
			shiftPaymentKeys.detail(shiftId),
			(prev) =>
				prev
					? {
							...prev,
							workers: prev.workers.map((w) =>
								w.user.id === userId ? { ...w, payment } : w,
							),
							// Totals are server-side sums; recomputing the two that moved
							// keeps the header honest without a second request.
							totals: {
								...prev.totals,
								transferredAmount:
									prev.totals.transferredAmount +
									(payment.transferredAmount -
										(prev.workers.find((w) => w.user.id === userId)?.payment
											.transferredAmount ?? 0)),
								remainingAmount: Math.max(
									0,
									prev.totals.remainingAmount -
										(payment.transferredAmount -
											(prev.workers.find((w) => w.user.id === userId)?.payment
												.transferredAmount ?? 0)),
								),
							},
						}
					: prev,
		);
	}

	// No auto-retry: the employer sees the error and can simply send again —
	// recording a payment is absolute, so a repeat is harmless.
	const record = useMutation({
		mutationFn: (body: RecordPaymentPayload) =>
			ShiftPaymentApi.recordPayment(shiftId, body),
		onSuccess: async (res, { userId }) => {
			if (res?.error === ShiftPaymentErrorCodes.WorkerNotOnShift) {
				// They left or were removed since the list loaded. That is a stale
				// screen, not a bad amount, so reload rather than blaming the input.
				closePaySheet();
				await load();
				return;
			}
			if (res?.error || !res?.payment) {
				setSheetError(res?.message ?? t("errors.recordFailed"));
				return;
			}

			applyPayment(userId, res.payment);
			closePaySheet();
			// What this worker is still owed overall has moved with it. Not waited
			// for: that list is on another screen.
			refreshPendingPayments();
		},
		onError: () => setSheetError(t("errors.recordFailed")),
	});

	/**
	 * Records what the employer says they transferred.
	 *
	 * `status` marks the worker settled when the numbers cannot say it — a lower
	 * agreed figure, or part paid in cash.
	 */
	function handleRecordPayment(
		status?: ShiftPaymentStatusType,
		reason?: string,
	) {
		if (!shiftId || !payingWorker || record.isPending) return;
		if (amount === 0 && !status) {
			setSheetError(t("errors.amountRequired"));
			return;
		}
		setSheetError(null);
		record.mutate({
			userId: payingWorker.user.id,
			// What the worker was paid in all, not an addition: the server stores
			// this figure as it is.
			amount,
			status,
			reason,
		});
	}

	// ── Search and selection ───────────────────────────────────────────────

	const [search, setSearch] = useState("");
	/** By user id: the list is re-read after every bulk action. */
	const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
	const [isBulkRecording, setIsBulkRecording] = useState(false);

	const allWorkers = data?.workers ?? [];
	const query = search.trim().toLowerCase();
	const workers = query
		? allWorkers.filter(
				(w) =>
					w.user.name.toLowerCase().includes(query) ||
					w.user.username.toLowerCase().includes(query),
			)
		: allWorkers;
	// Only people still on the list: one who left the shift since drops out.
	const selected = allWorkers.filter((w) => selectedIds.has(w.user.id));
	const isAllSelected =
		workers.length > 0 && workers.every((w) => selectedIds.has(w.user.id));

	function toggleSelect(userId: string) {
		setSelectedIds((prev) => {
			const next = new Set(prev);
			if (next.has(userId)) next.delete(userId);
			else next.add(userId);
			return next;
		});
	}

	/** Everyone the search shows, or nobody when they already are. */
	function toggleSelectAll() {
		setSelectedIds(
			isAllSelected ? new Set() : new Set(workers.map((w) => w.user.id)),
		);
	}

	const clearSelection = () => setSelectedIds(new Set());

	/**
	 * Records one request per worker, side by side, then re-reads the list —
	 * patching N rows in place is not worth it for a screen that already
	 * re-reads on focus. Says how many went through; the ones that did not
	 * stay selected so they can be tried again.
	 */
	async function recordMany(
		entries: (RecordPaymentPayload & { userId: string })[],
	) {
		if (entries.length === 0 || isBulkRecording) return;
		setIsBulkRecording(true);
		try {
			const results = await Promise.all(
				entries.map((entry) =>
					ShiftPaymentApi.recordPayment(shiftId, entry)
						.then((res) => !res?.error && !!res?.payment)
						.catch(() => false),
				),
			);
			const failed = entries.filter((_, i) => !results[i]).map((e) => e.userId);
			const done = entries.length - failed.length;
			if (done > 0)
				Toast.show({ type: "success", text1: t("bulk.done", { count: done }) });
			if (failed.length > 0)
				Toast.show({
					type: "error",
					text1: t("bulk.failed", { count: failed.length }),
				});
			setSelectedIds(new Set(failed));
			await load();
			refreshPendingPayments();
		} finally {
			setIsBulkRecording(false);
		}
	}

	/**
	 * Marks everyone selected as paid what they are owed. Someone already paid
	 * is left alone, and someone with no figure yet is skipped — there is
	 * nothing to record for them until an amount is set.
	 */
	function markSelectedPaid() {
		return markPaid(selected);
	}

	/** Everyone on the shift still unpaid — the same rules as a selection. */
	function markAllPaid() {
		return markPaid(allWorkers);
	}

	function markPaid(workers: ShiftPaymentWorkerType[]) {
		return recordMany(
			workers
				.filter(
					(w) =>
						w.payment.paymentStatus !== ShiftPaymentStatusTypes.Paid &&
						w.payment.defaultAmount > 0,
				)
				.map((w) => ({
					userId: w.user.id,
					amount: w.payment.defaultAmount,
					status: ShiftPaymentStatusTypes.Paid,
				})),
		);
	}

	/**
	 * Gives everyone selected the same amount, keeping whether each was paid.
	 * The server tells each worker whose amount went up or down, with the reason.
	 */
	function setSelectedAmount(newAmount: number, reason?: string) {
		if (newAmount <= 0) return;
		return recordMany(
			selected.map((w) => ({
				userId: w.user.id,
				amount: newAmount,
				status: w.payment.paymentStatus,
				reason,
			})),
		);
	}

	return {
		shiftId,
		shift: data?.shift ?? null,
		workers,
		hasAnyWorkers: allWorkers.length > 0,
		search,
		setSearch,
		selected,
		selectedIds,
		isAllSelected,
		toggleSelect,
		toggleSelectAll,
		clearSelection,
		isBulkRecording,
		markSelectedPaid,
		markAllPaid,
		allWorkers,
		setSelectedAmount,
		totals: data?.totals ?? null,
		// Loading until the session is there to ask with, not only while asking:
		// opened cold, an empty roster would otherwise show first.
		isLoading: !token || payments.isLoading,
		hasFailed: payments.isError,
		isRefreshing,
		handleRefresh,
		// Wrapped so a button's press event is not handed on as fetch options.
		reload: () => load(),

		payingWorker,
		amount,
		setAmount,
		isRecording: record.isPending,
		sheetError,
		openPaySheet,
		closePaySheet,
		handleRecordPayment,
	};
}
