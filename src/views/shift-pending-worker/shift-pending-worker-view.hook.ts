import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { type Decision, Decisions } from "@/common/types/action.type";
import {
	JobUserStatusTypes,
	ShiftUserStatusTypes,
} from "@/common/types/entity.type";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { setJobWorkerStatus } from "@/features/job-worker-list/job-workers.actions";
import useRefetchOnFocus from "@/features/query/refetch-on-focus.hook";
import { useShiftRoster } from "@/features/shift/api/shift-roster.query";
import type { ShiftRosterWorkerType } from "@/features/shift/types/shift-worker-list.type";
import { handleShiftWorker } from "@/features/shift-detail-employer/shift-detail.actions";
import { useShiftDetail } from "@/features/shift-detail-employer/shift-detail.query";
import type { ShiftWorkerType } from "@/features/shift-detail-employer/shift-detail-employer.type";

/**
 * Two different approvals, deliberately kept apart: the shift tab decides
 * whether they work *this shift*, the job tab whether they are on the job at
 * all. See `docs/shift-workers.md` §4.
 */
export const ShiftPendingTabs = { Shift: "shift", Job: "job" } as const;
export type ShiftPendingTab =
	(typeof ShiftPendingTabs)[keyof typeof ShiftPendingTabs];

export default function useShiftPendingWorkerView() {
	const { shiftId } = useLocalSearchParams<{ shiftId: string }>();
	const { token } = useAuth();

	const { data: roster, isError, refetch } = useShiftRoster(shiftId);
	const [isRefreshing, setIsRefreshing] = useState(false);
	const [activeTab, setActiveTab] = useState<ShiftPendingTab>(
		ShiftPendingTabs.Shift,
	);
	const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
	const [processingIds, setProcessingIds] = useState<string[]>([]);
	/** Non-empty while the slot picker is open, for those workers. */
	const [slotWorkers, setSlotWorkers] = useState<ShiftWorkerType[]>([]);

	// For the slot picker and the header. The shift detail screen has usually
	// read this already; opened cold, it is read here.
	const shiftDetail = useShiftDetail(shiftId).data;
	const slots = shiftDetail?.slots ?? [];
	const hasSlots = slots.length > 0;

	// `refetch` asks even while the query is still waiting for the session, so
	// the wait is repeated here.
	const fetchRoster = useCallback(async () => {
		if (!token || !shiftId) return;
		await refetch();
	}, [token, shiftId, refetch]);

	// On every visit: a worker approved onto the job from their profile, which
	// this page opens, would otherwise still be listed on coming back.
	useRefetchOnFocus(fetchRoster);

	/**
	 * `exit` first, every time. This endpoint is the only one that returns
	 * workers who are off the shift, and on those rows `status` is the state
	 * they would come back to — so an applicant the employer already denied
	 * still reads as `pending` and would otherwise sit in this tab awaiting a
	 * decision that has been made.
	 */
	const onShift = (roster?.workers ?? []).filter((w) => !w.exit);
	const shiftPending = onShift.filter(
		(w) => w.status === ShiftUserStatusTypes.Pending,
	);
	const jobPending = onShift.filter(
		(w) => w.jobStatus === JobUserStatusTypes.Pending,
	);
	const workers =
		activeTab === ShiftPendingTabs.Shift ? shiftPending : jobPending;

	/**
	 * Nobody on the shift at all, as opposed to nobody left in this tab —
	 * `counts` ignores the filter, so it is what the copy should read from.
	 */
	const isShiftEmpty = (roster?.counts.total ?? 0) === 0;

	async function handleRefresh() {
		if (isRefreshing) return;
		setIsRefreshing(true);
		try {
			await fetchRoster();
		} finally {
			setIsRefreshing(false);
		}
	}

	function handleChangeTab(tab: ShiftPendingTab) {
		setActiveTab(tab);
		// The two tabs are different decisions, so a selection made in one
		// must not carry into the other.
		setSelectedIds(new Set());
	}

	function toggleSelect(workerId: string) {
		setSelectedIds((prev) => {
			const next = new Set(prev);
			if (next.has(workerId)) next.delete(workerId);
			else next.add(workerId);
			return next;
		});
	}

	const isAllSelected =
		workers.length > 0 && workers.every((w) => selectedIds.has(w.id));

	function toggleSelectAll() {
		setSelectedIds(
			isAllSelected ? new Set() : new Set(workers.map((w) => w.id)),
		);
	}

	const isProcessing = (workerId: string) => processingIds.includes(workerId);

	/** The roster row as the slot picker and the worker store want it. */
	function toShiftWorker(worker: ShiftRosterWorkerType): ShiftWorkerType {
		return { ...worker, shiftId, jobId: roster?.jobId ?? "" };
	}

	async function decide(workerIds: string[], action: Decision) {
		if (!token || workerIds.length === 0) return;
		setProcessingIds((prev) => [...prev, ...workerIds]);
		try {
			if (activeTab === ShiftPendingTabs.Shift) {
				// Changes the cached shift too, so the shift detail screen behind
				// this one is in step when the user goes back.
				await handleShiftWorker({
					type: "status",
					action,
					shiftId,
					workerIds,
					token,
				});
			} else {
				// The job-level decision, which is a different row from the
				// shift status and needs the parent job's id.
				const jobId = roster?.jobId;
				if (!jobId) return;
				await Promise.all(
					workerIds.map((workerId) =>
						setJobWorkerStatus(token, {
							jobId,
							workerId,
							status:
								action === Decisions.Accept ? JobUserStatusTypes.Joined : null,
						}),
					),
				);
			}
			setSelectedIds((prev) => {
				const next = new Set(prev);
				for (const id of workerIds) {
					next.delete(id);
				}
				return next;
			});
			// `counts` moves as a result of the decision and cannot be derived
			// client-side, so the list is re-read rather than patched.
			await fetchRoster();
		} finally {
			setProcessingIds((prev) => prev.filter((id) => !workerIds.includes(id)));
		}
	}

	/**
	 * Approving onto a shift with slots assigns and approves in one call, so
	 * the slot picker stands in for the plain approve there.
	 */
	function handleApprove(worker: ShiftRosterWorkerType) {
		if (activeTab === ShiftPendingTabs.Shift && hasSlots) {
			return setSlotWorkers([toShiftWorker(worker)]);
		}
		decide([worker.id], Decisions.Accept);
	}

	function handleReject(worker: ShiftRosterWorkerType) {
		decide([worker.id], Decisions.Reject);
	}

	function handleBulkApprove() {
		const selected = workers.filter((w) => selectedIds.has(w.id));
		if (selected.length === 0) return;
		if (activeTab === ShiftPendingTabs.Shift && hasSlots) {
			return setSlotWorkers(selected.map(toShiftWorker));
		}
		decide(
			selected.map((w) => w.id),
			Decisions.Accept,
		);
	}

	function handleBulkReject() {
		const selected = workers.filter((w) => selectedIds.has(w.id));
		decide(
			selected.map((w) => w.id),
			Decisions.Reject,
		);
	}

	/**
	 * The picker fires its own request and closes itself, so the roster is
	 * re-read on the way out rather than being told what changed.
	 */
	async function handleCloseSlotPicker() {
		setSlotWorkers([]);
		setSelectedIds(new Set());
		await fetchRoster();
	}

	function openWorker(worker: ShiftRosterWorkerType) {
		if (!roster) return;
		router.push(`/employer/jobs/${roster.jobId}/workers/${worker.id}`);
	}

	return {
		shiftId,
		shiftDetail,
		workers,
		counts: roster?.counts ?? null,
		shiftPendingCount: shiftPending.length,
		jobPendingCount: jobPending.length,
		isShiftEmpty,
		// Loading until there is an answer, which also covers the wait for the
		// session: opened cold, an empty roster would otherwise show first.
		isLoading: roster === undefined && !isError,
		hasFailed: isError,
		isRefreshing,
		handleRefresh,
		activeTab,
		handleChangeTab,
		selectedIds,
		toggleSelect,
		isAllSelected,
		toggleSelectAll,
		isProcessing,
		handleApprove,
		handleReject,
		handleBulkApprove,
		handleBulkReject,
		slotWorkers,
		handleCloseSlotPicker,
		openWorker,
	};
}
