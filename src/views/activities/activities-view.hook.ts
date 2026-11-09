import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Platform } from "react-native";
import { type Decision, Decisions } from "@/common/types/action.type";
import { JobUserStatusTypes } from "@/common/types/entity.type";
import { useAuth } from "@/features/auth/hooks/auth.context";
import {
	getShiftApplicants,
	refreshDueShifts,
	refreshEmployerActivity,
	refreshJobApplicants,
	removeDueShifts,
	removeJobApplicants,
	removeShiftApplicants,
} from "@/features/employer-activity/employer-activity.keys";
import {
	useDueShifts,
	useJobApplicantCount,
	useJobApplicants,
	useShiftApplicants,
} from "@/features/employer-activity/employer-activity.query";
import type { PendingApplicantJobType } from "@/features/job/types/pending-worker-employer.type";
import { setJobWorkerStatus } from "@/features/job-worker-list/job-workers.actions";
import useRefetchOnFocus from "@/features/query/refetch-on-focus.hook";
import { refreshPendingPayments } from "@/features/shift/api/pending-payment.keys";
import { usePendingPayments } from "@/features/shift/api/pending-payment.query";
import type { DueShiftType } from "@/features/shift/types/due-shift.type";
import type {
	PayAllPreparedType,
	PendingPaymentShiftType,
	PendingPaymentWorkerType,
} from "@/features/shift/types/pending-payment.type";
import type {
	PendingShiftType,
	PendingWorkerJobType,
} from "@/features/shift/types/pending-worker.type";
import { setPaymentsTabVisible } from "@/features/shift-payment/payment-confirmed.events";
import ShiftPaymentApi from "@/features/shift-payment/shift-payment.api";
import { refreshShiftPayments } from "@/features/shift-payment/shift-payment.keys";
import {
	ShiftPaymentErrorCodes,
	type ShiftPaymentStatusType,
	ShiftPaymentStatusTypes,
} from "@/features/shift-payment/shift-payment.type";
import useTranslate from "@/hooks/translate.hook";
import ShiftApi from "../../features/shift/api/shift.api";
import useActivitiesViewStore from "./activities-view.store";

/** One array each for "not read yet", so what is worked out from them stays put. */
const NO_PAYMENT_WORKERS: PendingPaymentWorkerType[] = [];
const NO_PENDING_JOBS: PendingWorkerJobType[] = [];
const NO_APPLICANT_JOBS: PendingApplicantJobType[] = [];
const NO_DUE_SHIFTS: DueShiftType[] = [];

/**
 * Applications to a job, versus applications to a shift on a job already
 * joined — and shifts that are over and only need marking finished.
 */
export const PendingTabs = {
	Shift: "shift",
	Job: "job",
	Due: "due",
	/** Workers still owed money on finished shifts. */
	Payment: "payment",
} as const;
export type PendingTab = (typeof PendingTabs)[keyof typeof PendingTabs];

export const VALID_PENDING_TABS: PendingTab[] = [
	PendingTabs.Shift,
	PendingTabs.Job,
	PendingTabs.Due,
	PendingTabs.Payment,
];

function isValidPendingTab(tab: unknown): tab is PendingTab {
	return typeof tab === "string" && VALID_PENDING_TABS.includes(tab as PendingTab);
}

/** A pending shift, flattened out of its job-status bucket. */
export type PendingShiftRow = PendingShiftType & {
	/** The applicants' status on the parent job — `"unknown"` if they have none. */
	jobStatus: string;
	key: string;
};

export default function useActivitiesView() {
	const {
		token,
		state: { auth },
		patchUser,
		updateUser,
	} = useAuth();
	const { t } = useTranslate("view:shiftPayments.");

	// On every visit: this is a tab, so it stays mounted while the employer
	// approves someone from a job's worker list, or finishes a shift from its
	// own screen — queues read once would quietly go out of date. What is on
	// screen stays there while it re-reads.
	useRefetchOnFocus(refreshEmployerActivity);

	// ── Shift applications ──────────────────────────────────────────────────

	const shiftApplicants = useShiftApplicants();
	const pendingJobs = shiftApplicants.data ?? NO_PENDING_JOBS;
	const wasFetched = shiftApplicants.data !== undefined;
	const [isRefreshing, setIsRefreshing] = useState(false);
	const isLoading = !!token && !wasFetched && !shiftApplicants.isError;
	async function reload() {
		if (!token) return;
		setIsRefreshing(true);
		try {
			await shiftApplicants.refetch();
		} finally {
			setIsRefreshing(false);
		}
	}
	function useHandleWorker() {
		const [processingWorkers, setProcessingWorkers] = useState<
			{ workerId: string; shiftId: string }[]
		>([]);
		async function handleWorker({
			workers,
			action,
		}: {
			workers: { workerId: string; shiftId: string }[];
			action: Decision;
		}) {
			// Checked before the spinners go up: bailing afterwards would leave
			// those rows spinning for good.
			if (!token) return;
			setProcessingWorkers((state) => [...workers, ...state]);
			// Resolved before the decision lands: removing a shift's last
			// applicant drops the shift, taking the jobId with it.
			const jobIdByShift = new Map(
				(getShiftApplicants() ?? [])
					.flatMap((job) => job.shifts)
					.map((shift) => [shift.shiftId, shift.jobId] as const),
			);
			try {
				// Returned, not just called: the rows only come off the list
				// once the server has actually accepted every decision.
				await Promise.all(
					workers.map(({ workerId, shiftId }) =>
						ShiftApi.handleWorker({
							type: "status",
							action,
							token,
							workerIds: [workerId],
							shiftId,
						}),
					),
				);
				removeShiftApplicants(workers);
				if (action === Decisions.Accept) {
					await syncApplicantsAfterShiftAccept(workers, jobIdByShift);
				}
			} finally {
				setProcessingWorkers((state) =>
					state.filter((worker) => !workers.includes(worker)),
				);
			}
		}
		return { processingWorkers, handleWorker };
	}
	/**
	 * One row per shift. The endpoint buckets by the applicants' status on the
	 * parent job, so `jobStatus` is carried down rather than dropped — it is
	 * what tells the employer these people are not on the job yet.
	 *
	 * That bucketing also means a shift appears once per job status its
	 * applicants hold, so `shiftId` alone is not unique across the flattened
	 * list and cannot be the list key.
	 */
	const pendingShifts = pendingJobs.flatMap((job) =>
		job.shifts.map((shift) => ({
			...shift,
			jobStatus: job.jobStatus,
			key: `${job.jobStatus}:${shift.shiftId}`,
		})),
	);

	// ── Job applications ────────────────────────────────────────────────────
	// A separate queue on a separate endpoint: these workers are not on the job
	// yet, so their decision is a job_user status, not a shift one.

	const params = useLocalSearchParams<{ tab?: string }>();

	const getInitialTab = (): PendingTab => {
		if (Platform.OS === "web" && typeof window !== "undefined") {
			try {
				const searchParams = new URLSearchParams(window.location.search);
				const urlTab = searchParams.get("tab");
				if (isValidPendingTab(urlTab)) return urlTab;
			} catch {
				// Ignore
			}
		}
		if (isValidPendingTab(params.tab)) return params.tab;
		return PendingTabs.Shift;
	};

	const [activeTab, setActiveTabState] = useState<PendingTab>(getInitialTab);

	useEffect(() => {
		if (isValidPendingTab(params.tab) && params.tab !== activeTab) {
			setActiveTabState(params.tab);
		}
	}, [params.tab, activeTab]);

	useEffect(() => {
		if (Platform.OS !== "web" || typeof window === "undefined") return;

		const handlePopState = () => {
			try {
				const searchParams = new URLSearchParams(window.location.search);
				const tabParam = searchParams.get("tab");
				if (isValidPendingTab(tabParam)) {
					setActiveTabState(tabParam);
				} else {
					setActiveTabState(PendingTabs.Shift);
				}
			} catch {
				// Ignore
			}
		};

		window.addEventListener("popstate", handlePopState);
		return () => window.removeEventListener("popstate", handlePopState);
	}, []);

	const setActiveTab = useCallback((newTab: PendingTab) => {
		setActiveTabState(newTab);
		if (Platform.OS === "web" && typeof window !== "undefined") {
			try {
				const url = new URL(window.location.href);
				url.searchParams.set("tab", newTab);
				window.history.replaceState(null, "", url.toString());
			} catch {
				// Ignore
			}
		}
		try {
			router.setParams({ tab: newTab });
		} catch {
			// Ignore
		}
	}, []);
	// Read only once the tab is opened — the shift queue is what the screen
	// lands on — and kept up to date from then on.
	const [hasOpenedJobTab, setHasOpenedJobTab] = useState(false);
	useEffect(() => {
		if (activeTab === PendingTabs.Job) setHasOpenedJobTab(true);
	}, [activeTab]);
	const applicants = useJobApplicants(
		activeTab === PendingTabs.Job || hasOpenedJobTab,
	);
	const applicantJobs = applicants.data?.jobs ?? NO_APPLICANT_JOBS;
	const wereApplicantsFetched = applicants.data !== undefined;
	// Until then, a count-only read for the tab's number — it deliberately
	// leaves the queue unread, so opening the tab still loads it in full.
	const applicantCount = useJobApplicantCount(!wereApplicantsFetched);
	const applicantTotal = applicants.data?.total ?? applicantCount.data ?? 0;
	const [isRefreshingApplicants, setIsRefreshingApplicants] = useState(false);
	const isLoadingApplicants =
		!!token &&
		activeTab === PendingTabs.Job &&
		!wereApplicantsFetched &&
		!applicants.isError;

	/**
	 * Approving someone onto a shift joins them to the job in the same
	 * transaction, so a decision made in the shift tab can silently take a
	 * worker out of the job queue — and with them, possibly the last thing the
	 * job tab's badge was counting.
	 *
	 * Their row goes first for immediate feedback, then the queue is re-read so
	 * the badge is right even when this screen never held that worker: the
	 * list when the tab has been opened, only the count when it has not.
	 */
	async function syncApplicantsAfterShiftAccept(
		workers: { workerId: string; shiftId: string }[],
		jobIdByShift: Map<string, string>,
	) {
		const approved = workers.flatMap(({ workerId, shiftId }) => {
			const jobId = jobIdByShift.get(shiftId);
			return jobId ? [{ workerId, jobId }] : [];
		});
		if (approved.length > 0) removeJobApplicants(approved);
		try {
			await refreshJobApplicants();
		} catch {
			// The decision itself succeeded; a stale badge is not worth
			// surfacing an error over, and pull-to-refresh corrects it.
		}
	}

	async function reloadApplicants() {
		if (!token) return;
		setIsRefreshingApplicants(true);
		try {
			await applicants.refetch();
		} finally {
			setIsRefreshingApplicants(false);
		}
	}

	/**
	 * True when the response was cut short: `total` is counted without the
	 * limit, so the employer has more applicants than this screen can show.
	 */
	const loadedApplicants = applicantJobs.reduce(
		(sum, job) => sum + job.workers.length,
		0,
	);
	const isApplicantListTruncated = applicantTotal > loadedApplicants;

	function useHandleApplicant() {
		const [processingApplicants, setProcessingApplicants] = useState<
			{ workerId: string; jobId: string }[]
		>([]);
		async function handleApplicant({
			applicants,
			action,
		}: {
			applicants: { workerId: string; jobId: string }[];
			action: Decision;
		}) {
			if (!token) return;
			setProcessingApplicants((state) => [...applicants, ...state]);
			try {
				// Approving puts them on the job; rejecting takes the job_user
				// row away entirely, which is what a null status means here.
				const status =
					action === Decisions.Accept ? JobUserStatusTypes.Joined : null;
				await Promise.all(
					applicants.map(({ workerId, jobId }) =>
						setJobWorkerStatus(token, { jobId, workerId, status }),
					),
				);
				removeJobApplicants(applicants);
			} finally {
				setProcessingApplicants((state) =>
					state.filter((applicant) => !applicants.includes(applicant)),
				);
			}
		}
		return { processingApplicants, handleApplicant };
	}

	// ── Due shifts ──────────────────────────────────────────────────────────
	// Shifts whose end time has passed but that are still in progress. Loaded
	// with the screen rather than when the tab opens: the tab's badge needs
	// the count, and the list is small enough that the count is the list.

	const due = useDueShifts();
	const dueShifts = due.data?.shifts ?? NO_DUE_SHIFTS;
	const dueTotal = due.data?.total ?? 0;
	const wereDueFetched = due.data !== undefined;
	const hasDueShiftsAlert = useActivitiesViewStore(
		(state) => state.hasDueShiftsAlert,
	);
	const [isRefreshingDue, setIsRefreshingDue] = useState(false);
	const isLoadingDue = !!token && !wereDueFetched && !due.isError;
	const [finishingShiftIds, setFinishingShiftIds] = useState<string[]>([]);

	async function reloadDue() {
		if (!token) return;
		setIsRefreshingDue(true);
		try {
			await due.refetch();
		} finally {
			setIsRefreshingDue(false);
		}
	}

	/**
	 * Marks one shift finished. The row only leaves once the server agrees;
	 * either way the server's message comes up as a toast.
	 */
	async function finishShift(shiftId: string) {
		if (!token || finishingShiftIds.includes(shiftId)) return;
		setFinishingShiftIds((ids) => [...ids, shiftId]);
		try {
			if (await ShiftApi.finish({ token, shiftId })) {
				removeDueShifts(shiftId);
			}
		} finally {
			setFinishingShiftIds((ids) => ids.filter((id) => id !== shiftId));
		}
	}

	const [isFinishingAll, setIsFinishingAll] = useState(false);

	/**
	 * Finishes every due shift, not only the ones loaded here. Only the ones
	 * the server reports finished leave the list, and the count is re-read
	 * after, since it covers shifts beyond this page.
	 */
	async function finishAllDue() {
		if (!token || isFinishingAll) return;
		setIsFinishingAll(true);
		try {
			const ids = await ShiftApi.finishAllDue({ token });
			if (ids) {
				removeDueShifts(ids);
				await refreshDueShifts();
			}
		} finally {
			setIsFinishingAll(false);
		}
	}

	/**
	 * The account setting that makes the server finish ended shifts on its
	 * own, hourly. Patched locally first so the switch moves with the tap,
	 * and put back if the save fails — the same as the profile toggles.
	 *
	 * Turning it on also finishes what is already due, rather than leaving
	 * the list sitting there until the cron next runs: switching it on says
	 * these shifts should be finished, and waiting an hour to act on that
	 * reads as the switch not working.
	 */
	const autoFinishShifts = auth?.user.autoFinishShifts ?? false;
	async function setAutoFinishShifts(checked: boolean) {
		patchUser({ autoFinishShifts: checked });
		try {
			await updateUser({ autoFinishShifts: checked });
		} catch (e) {
			console.error("Failed to update autoFinishShifts", e);
			patchUser({ autoFinishShifts: !checked });
			return;
		}
		// Nothing due: no request, and no "0 shifts finished" toast.
		if (checked && dueShifts.length > 0) {
			await finishAllDue();
		}
	}

	const isDueListTruncated = dueTotal > dueShifts.length;

	// ── Awaiting payment ────────────────────────────────────────────────────
	// The same cached list the pay-out screens change: a payment recorded
	// there, or confirmed by the worker, re-reads it. Read with the screen,
	// like the due list — the tab's dot needs to know.

	const payments = usePendingPayments();
	const paymentWorkers = payments.data?.workers ?? NO_PAYMENT_WORKERS;
	const paymentTotal = payments.data?.totalRemaining ?? 0;
	const werePaymentsFetched = payments.data !== undefined;
	const hasPendingPaymentAlert = useActivitiesViewStore(
		(state) => state.hasPendingPaymentAlert,
	);
	const [isRefreshingPayments, setIsRefreshingPayments] = useState(false);
	const isLoadingPayments = !!token && payments.isLoading;

	/** Re-reads every cached payment list, this one included. */
	const fetchPayments = refreshPendingPayments;

	useFocusEffect(
		useCallback(() => {
			if (!token || activeTab !== PendingTabs.Payment) return;
			// While this tab is on screen, a worker confirming they were paid
			// also shows a banner. Cleared on blur and on switching tabs.
			setPaymentsTabVisible(true);
			// Paying also happens on each shift's pay-out screen, so coming
			// back to this tab re-reads the list.
			refreshPendingPayments().catch(() => {
				// Pull-to-refresh is there if this misses.
			});
			return () => setPaymentsTabVisible(false);
		}, [token, activeTab]),
	);

	// ── Paying one worker for one shift ─────────────────────────────────────

	const [payingShift, setPayingShift] = useState<{
		worker: PendingPaymentWorkerType;
		shift: PendingPaymentShiftType;
	} | null>(null);
	const [shiftPayAmount, setShiftPayAmount] = useState(0);
	const [isRecordingShiftPay, setIsRecordingShiftPay] = useState(false);
	const [shiftPayError, setShiftPayError] = useState<string | null>(null);

	/** Opens the QR sheet for one shift, starting at what is still owed. */
	function openShiftPay(
		worker: PendingPaymentWorkerType,
		shift: PendingPaymentShiftType,
	) {
		setPayingShift({ worker, shift });
		setShiftPayAmount(shift.remainingAmount);
		setShiftPayError(null);
	}

	function closeShiftPay() {
		setPayingShift(null);
		setShiftPayAmount(0);
		setShiftPayError(null);
	}

	/**
	 * Records what was paid for that one shift. `status` settles it without an
	 * amount, or — as `unpaid` — only corrects what they are owed.
	 */
	async function recordShiftPay(
		status?: ShiftPaymentStatusType,
		reason?: string,
	) {
		if (!token || !payingShift || isRecordingShiftPay) return;
		if (shiftPayAmount === 0 && !status) {
			setShiftPayError(t("errors.amountRequired"));
			return;
		}
		setIsRecordingShiftPay(true);
		setShiftPayError(null);
		try {
			const res = await ShiftPaymentApi.recordPayment(
				payingShift.shift.shiftId,
				{
					userId: payingShift.worker.user.id,
					amount: shiftPayAmount,
					status: status ?? ShiftPaymentStatusTypes.Paid,
					reason,
				},
			);
			if (res?.error === ShiftPaymentErrorCodes.WorkerNotOnShift) {
				// They came off the shift since this loaded — a stale list,
				// not a bad amount.
				closeShiftPay();
				await fetchPayments();
				return;
			}
			if (res?.error || !res?.payment) {
				setShiftPayError(res?.message ?? t("errors.recordFailed"));
				return;
			}
			closeShiftPay();
			// That shift's own pay-out screen is stale now too.
			refreshShiftPayments(payingShift.shift.shiftId);
			await fetchPayments();
		} catch {
			setShiftPayError(t("errors.recordFailed"));
		} finally {
			setIsRecordingShiftPay(false);
		}
	}

	// ── Paying a worker everything at once ──────────────────────────────────

	const [payAllUserId, setPayAllUserId] = useState<string | null>(null);
	const [payAllPrepared, setPayAllPrepared] =
		useState<PayAllPreparedType | null>(null);
	const [isPreparingPayAll, setIsPreparingPayAll] = useState(false);
	const [isConfirmingPayAll, setIsConfirmingPayAll] = useState(false);
	const [payAllError, setPayAllError] = useState<string | null>(null);

	/**
	 * Opens the one-QR sheet for a worker. The total and the shift ids come
	 * from the server rather than from this screen, so what is confirmed is
	 * what was on the QR — not whatever the list happened to be holding.
	 */
	async function openPayAll(userId: string) {
		if (!token) return;
		setPayAllUserId(userId);
		setPayAllPrepared(null);
		setPayAllError(null);
		setIsPreparingPayAll(true);
		try {
			const prepared = await ShiftApi.preparePayAll({ token, userId });
			if (!prepared) {
				// Nothing left owed: the list is stale, so close and re-read.
				setPayAllUserId(null);
				await fetchPayments();
				return;
			}
			setPayAllPrepared(prepared);
		} catch {
			setPayAllError(t("errors.recordFailed"));
		} finally {
			setIsPreparingPayAll(false);
		}
	}

	function closePayAll() {
		setPayAllUserId(null);
		setPayAllPrepared(null);
		setPayAllError(null);
	}

	/** Confirms with the ids the server handed out, then re-reads the list. */
	async function confirmPayAll() {
		if (!token || !payAllUserId || !payAllPrepared || isConfirmingPayAll)
			return;
		setIsConfirmingPayAll(true);
		setPayAllError(null);
		try {
			const result = await ShiftApi.confirmPayAll({
				token,
				userId: payAllUserId,
				shiftIds: payAllPrepared.shiftIds,
			});
			if (!result) {
				setPayAllError(t("errors.recordFailed"));
				return;
			}
			closePayAll();
			// Several shifts were settled at once: every pay-out screen in
			// the cache is stale.
			refreshShiftPayments();
			await fetchPayments();
		} catch {
			setPayAllError(t("errors.recordFailed"));
		} finally {
			setIsConfirmingPayAll(false);
		}
	}

	async function reloadPayments() {
		if (!token) return;
		setIsRefreshingPayments(true);
		try {
			await fetchPayments();
		} finally {
			setIsRefreshingPayments(false);
		}
	}

	return {
		pendingShifts,
		isRefreshing,
		isLoading,
		reload,
		useHandleWorker,
		activeTab,
		setActiveTab,
		applicantJobs,
		applicantTotal,
		loadedApplicants,
		isApplicantListTruncated,
		isLoadingApplicants,
		isRefreshingApplicants,
		reloadApplicants,
		useHandleApplicant,
		dueShifts,
		dueTotal,
		// The fetched list once there is one; init's flag until then.
		hasDueShiftsBadge: wereDueFetched
			? dueShifts.length > 0
			: hasDueShiftsAlert,
		hasPendingPaymentBadge: werePaymentsFetched
			? paymentWorkers.length > 0
			: hasPendingPaymentAlert,
		isDueListTruncated,
		isLoadingDue,
		isRefreshingDue,
		reloadDue,
		finishShift,
		finishingShiftIds,
		finishAllDue,
		isFinishingAll,
		autoFinishShifts,
		setAutoFinishShifts,
		paymentWorkers,
		paymentTotal,
		isLoadingPayments,
		isRefreshingPayments,
		reloadPayments,
		payAllUserId,
		payAllPrepared,
		isPreparingPayAll,
		isConfirmingPayAll,
		payAllError,
		openPayAll,
		closePayAll,
		confirmPayAll,
		payingShift,
		shiftPayAmount,
		setShiftPayAmount,
		isRecordingShiftPay,
		shiftPayError,
		openShiftPay,
		closeShiftPay,
		recordShiftPay,
	};
}
