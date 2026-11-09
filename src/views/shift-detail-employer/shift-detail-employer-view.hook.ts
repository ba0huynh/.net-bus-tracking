import { useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { Decision } from "@/common/types/action.type";
import { ShiftUserStatusEnum } from "@/constants/DatabaseEnum";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { refreshDueShifts } from "@/features/employer-activity/employer-activity.keys";
import ShiftApi from "@/features/shift/api/shift.api";
import { handleShiftWorker } from "@/features/shift-detail-employer/shift-detail.actions";
import { useShiftDetail } from "@/features/shift-detail-employer/shift-detail.query";
import type { ShiftWorkerType } from "@/features/shift-detail-employer/shift-detail-employer.type";

/** One array for "not read yet", so the lists worked out from it stay put. */
const NO_WORKERS: ShiftWorkerType[] = [];

export default function useShiftDetailEmployerView() {
	const { token } = useAuth();
	const { shiftId } = useLocalSearchParams<{ shiftId: string }>();

	// Read again every time the screen opens, with the copy in hand shown
	// meanwhile — see `useShiftDetail`.
	const detail = useShiftDetail(shiftId);
	const shiftDetail = detail.data;
	const allWorkers = shiftDetail?.workers ?? NO_WORKERS;
	const handleWorker = handleShiftWorker;

	const [isRefreshing, setIsRefreshing] = useState(false);
	const [isFinishing, setIsFinishing] = useState(false);
	const [selectedUsers, setSelectedUsers] = useState<Set<ShiftWorkerType>>(
		new Set(),
	);
	const [showBulkKickConfirm, setShowBulkKickConfirm] = useState(false);
	const [showBulkSlotModal, setShowBulkSlotModal] = useState(false);

	const slots = shiftDetail?.slots ?? [];
	const hasSlots = slots.length > 0;
	const approvedWorkers = allWorkers.filter(
		(w) => w.status !== ShiftUserStatusEnum.Pending,
	);
	const pendingWorkers = allWorkers.filter(
		(w) => w.status === ShiftUserStatusEnum.Pending,
	);

	const usersBySlot = (() => {
		const slotMap: Record<string, ShiftWorkerType[]> = {};
		const unassigned: ShiftWorkerType[] = [];
		slots.forEach((slot) => {
			slotMap[slot.id] = [];
		});
		approvedWorkers.forEach((user) => {
			if (user.slotId && slotMap[user.slotId]) slotMap[user.slotId].push(user);
			else unassigned.push(user);
		});
		return { slotMap, unassigned };
	})();

	const allApprovedUsers: ShiftWorkerType[] = hasSlots
		? [
				...slots.flatMap((slot) => usersBySlot.slotMap[slot.id]),
				...usersBySlot.unassigned,
			]
		: approvedWorkers;

	/**
	 * Started and still open: the sticky bar at the foot of the screen offers
	 * to mark it finished. From the start time, not the end — some shifts wrap
	 * up early, and the employer should not have to wait out the clock.
	 * `isDue` is the narrower "its end time has passed", for the wording.
	 */
	const startsAt = shiftDetail
		? new Date(shiftDetail.startTime).getTime()
		: null;
	const endsAt = shiftDetail ? new Date(shiftDetail.endTime).getTime() : null;
	const isInProgress = shiftDetail?.status === "in_progress";
	// Held rather than read on each render, and moved on at the start and the
	// end — so the bar appears, and its wording changes, for someone who had
	// the screen open at that moment.
	const [now, setNow] = useState(() => Date.now());
	const nextChange =
		startsAt !== null && startsAt > now
			? startsAt
			: endsAt !== null && endsAt > now
				? endsAt
				: null;
	useEffect(() => {
		// Nothing left to wait for — and no timer to keep re-arming.
		if (!isInProgress || nextChange === null) return;
		// Capped: a timer far longer than this fires at once on Android.
		const wait = Math.min(Math.max(nextChange - Date.now(), 0), 24 * 3600_000);
		const timer = setTimeout(() => setNow(Date.now()), wait);
		return () => clearTimeout(timer);
	}, [isInProgress, nextChange]);
	const canFinish = isInProgress && startsAt !== null && startsAt <= now;
	const isDue = canFinish && endsAt !== null && endsAt <= now;

	async function handleFinish() {
		if (!token || !shiftId || isFinishing) return;
		setIsFinishing(true);
		try {
			// Only on success: a refusal already came through as a toast, and
			// re-reading would just redraw the same screen.
			if (await ShiftApi.finish({ token, shiftId })) {
				// It also leaves the activities tab's "to finish" queue.
				refreshDueShifts();
				await detail.refetch();
			}
		} finally {
			setIsFinishing(false);
		}
	}

	async function handleRefresh() {
		if (!token) return;
		setIsRefreshing(true);
		try {
			await detail.refetch();
		} finally {
			setIsRefreshing(false);
		}
	}

	function handleSelectUser(user: ShiftWorkerType) {
		setSelectedUsers((prev) => {
			const next = new Set(prev);
			if (next.has(user)) next.delete(user);
			else next.add(user);
			return next;
		});
	}

	/** Selects exactly these — or nobody, with an empty list. */
	function selectWorkers(workers: ShiftWorkerType[]) {
		setSelectedUsers(new Set(workers));
	}

	function handleChangeSlot(worker: ShiftWorkerType) {
		setSelectedUsers(new Set([worker]));
		setShowBulkSlotModal(true);
	}

	function handleBulkKick(reason?: string) {
		if (!token) return;
		const workerIds = allApprovedUsers
			.filter((u) => selectedUsers.has(u))
			.map((u) => u.id);
		handleWorker({ type: "kick", shiftId, token, workerIds, reason });
		setSelectedUsers(new Set());
		setShowBulkKickConfirm(false);
	}

	return {
		shiftId,
		shiftDetail,
		slots,
		hasSlots,
		approvedWorkers,
		pendingWorkers,
		allApprovedUsers,
		usersBySlot,
		isRefreshing,
		selectedUsers,
		showBulkKickConfirm,
		setShowBulkKickConfirm,
		showBulkSlotModal,
		setShowBulkSlotModal,
		isDue,
		canFinish,
		isFinishing,
		handleFinish,
		handleRefresh,
		handleSelectUser,
		selectWorkers,
		handleChangeSlot,
		handleBulkKick,
	};
}
