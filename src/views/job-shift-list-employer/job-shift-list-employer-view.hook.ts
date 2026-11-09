import { useLocalSearchParams } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import {
	type RecurrenceAction,
	RecurrenceActions,
} from "@/common/types/action.type";
import { ShiftUserStatusTypes } from "@/common/types/entity.type";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { refreshDueShifts } from "@/features/employer-activity/employer-activity.keys";
import { useEmployerJobDetail } from "@/features/job/job-detail-employer.query";
import useRefetchOnFocus from "@/features/query/refetch-on-focus.hook";
import ShiftApi from "@/features/shift/api/shift.api";
import {
	refreshJobShifts,
	useJobHasPendingShiftWorker,
	useJobShiftList,
} from "@/features/shift-list-employer/job-shifts.query";
import {
	type ShiftListEmployerFormatedType,
	type ShiftListEmployerType,
	type ShiftStatusType,
	ShiftStatusTypes,
} from "@/features/shift-list-employer/shift-list-employer.type";

const { Pending } = ShiftUserStatusTypes;

type ShowRecurrenceDeleteModal = ShiftListEmployerType[number] | string | null;

export type ShiftDateRange = { startTime: Date | null; endTime: Date | null };
const NO_RANGE: ShiftDateRange = { startTime: null, endTime: null };
/** One object for "not read yet", so the screen does not see a new list each render. */
const NO_SHIFTS: ShiftListEmployerFormatedType = {};

export default function useJobShiftListEmployerView() {
	const { id: jobId, tab: tabParam } = useLocalSearchParams<{
		id: string;
		tab?: string;
	}>();
	const { auth } = useAuth().state;
	const [isRefreshing, setIsRefreshing] = useState(false);
	const [showRecurrenceDeleteModal, setShowRecurrenceDeleteModal] =
		useState<ShowRecurrenceDeleteModal>(null);
	/** A shift, or a date group, waiting on a plain yes/no confirm. */
	const [deleteConfirm, setDeleteConfirm] =
		useState<ShowRecurrenceDeleteModal>(null);
	/** Why the employer is cancelling — what the workers holding a place are told. */
	const [cancelReason, setCancelReason] = useState("");
	const [range, setRange] = useState<ShiftDateRange>(NO_RANGE);
	/** Empty means the default below: shifts that are still open. */
	const [statuses, setStatuses] = useState<ShiftStatusType[]>([]);
	const [placeIds, setPlaceIds] = useState<string[]>([]);
	const { data: jobDetail } = useEmployerJobDetail(jobId);
	const jobPlaces =
		(jobDetail?.places as unknown as {
			id: string;
			placeId?: string;
			name?: string | null;
			address?: string;
		}[]) ?? [];
	// The job card's pending badge still deep links here with ?tab=pending;
	// that is a filter now, not a tab.
	const [pendingOnly, setPendingOnly] = useState(() => tabParam === Pending);
	const [showFilter, setShowFilter] = useState(false);
	const [showPlaceFilter, setShowPlaceFilter] = useState(false);
	const [finishingShiftIds, setFinishingShiftIds] = useState<string[]>([]);
	const [isFinishAllConfirmVisible, setIsFinishAllConfirmVisible] =
		useState(false);
	const [isFinishingAll, setIsFinishingAll] = useState(false);

	const hasPendingWorker = useJobHasPendingShiftWorker(jobId).data ?? false;

	/**
	 * One list, keyed by the filters — each combination is its own cached
	 * list, re-read whenever it is asked for again. Every filter lives in the
	 * modal now, so there is nothing else that can ask for a different set of
	 * shifts.
	 */
	const list = useJobShiftList(jobId, {
		// Finished and cancelled shifts are history — asked for by name in the
		// filter, never in the way by default.
		shiftStatus: statuses.length ? statuses : [ShiftStatusTypes.InProgress],
		pendingOnly,
		startTime: range.startTime?.toISOString() ?? null,
		endTime: range.endTime?.toISOString() ?? null,
		jobPlaceId: placeIds,
	});
	const shiftList = useMemo(
		() =>
			list.data?.pages.reduce<ShiftListEmployerFormatedType>((all, page) => {
				for (const [date, shifts] of Object.entries(page.shifts)) {
					all[date] = [...(all[date] ?? []), ...shifts];
				}
				return all;
			}, {}) ?? NO_SHIFTS,
		[list.data],
	);
	const isLoaded = list.data !== undefined || list.isError;
	const handleLoadMore = useCallback(() => {
		if (list.hasNextPage && !list.isFetchingNextPage) list.fetchNextPage();
	}, [list]);

	/** Re-reads this job's shifts — every cached filter, and the pending mark. */
	const handleFetchShift = useCallback(async () => {
		await refreshJobShifts(jobId);
	}, [jobId]);

	// On every visit: shifts are added, edited and decided on from the screens
	// this one opens, and coming back is not a mount.
	useRefetchOnFocus(handleFetchShift);

	function handleRangeChange(key: keyof ShiftDateRange, value: Date | null) {
		setRange((current) => ({ ...current, [key]: value }));
	}

	/** Turning every status off falls back to the default: open shifts only. */
	function togglePlace(placeId: string) {
		setPlaceIds((current) =>
			current.includes(placeId)
				? current.filter((p) => p !== placeId)
				: [...current, placeId],
		);
	}
	function toggleStatus(status: ShiftStatusType) {
		setStatuses((current) =>
			current.includes(status)
				? current.filter((s) => s !== status)
				: [...current, status],
		);
	}

	/**
	 * Turning it on clears the rest: "who is waiting on me" is a question
	 * about every shift, and leaving a date range or a status on would answer
	 * a narrower one while looking like it had answered this.
	 */
	function handlePendingOnly(checked: boolean) {
		setPendingOnly(checked);
		if (checked) setPlaceIds([]);
		if (checked) {
			setRange(NO_RANGE);
			setStatuses([]);
		}
	}

	function handleClearFilters() {
		setPlaceIds([]);
		setRange(NO_RANGE);
		setStatuses([]);
		setPendingOnly(false);
	}

	async function handleRefresh() {
		setIsRefreshing(true);
		await handleFetchShift();
		setIsRefreshing(false);
	}

	/**
	 * Only a shift that is still to end can be called off. One that has ended,
	 * been finished or been cancelled stays as it is — the server refuses it
	 * too, so this only keeps a dead button off the screen.
	 */
	function canCancelShift(shift: ShiftListEmployerType[number]) {
		return (
			shift.status === ShiftStatusTypes.InProgress &&
			new Date(shift.endTime).getTime() > Date.now()
		);
	}

	/**
	 * Whether this shift is over but still open — the row offers to finish it.
	 * Cancelled and finished ones never are.
	 */
	function isShiftDue(shift: ShiftListEmployerType[number]) {
		return (
			shift.status === ShiftStatusTypes.InProgress &&
			new Date(shift.endTime).getTime() <= Date.now()
		);
	}

	async function handleFinishShift(shiftId: string) {
		if (!auth || finishingShiftIds.includes(shiftId)) return;
		setFinishingShiftIds((ids) => [...ids, shiftId]);
		try {
			// Only on success: a refusal already came through as a toast.
			if (await ShiftApi.finish({ token: auth.session.token, shiftId })) {
				// It also leaves the activities tab's "to finish" queue.
				refreshDueShifts();
				await handleFetchShift();
			}
		} finally {
			setFinishingShiftIds((ids) => ids.filter((id) => id !== shiftId));
		}
	}

	/** Shifts on screen that are over but still open. */
	const dueCount = Object.values(shiftList).flat().filter(isShiftDue).length;

	/**
	 * Finishes every due shift of this job in one go — the server's own rule
	 * for "due", so a shift that ended a moment ago is included too.
	 */
	async function handleFinishAllDue() {
		setIsFinishAllConfirmVisible(false);
		if (!auth || isFinishingAll) return;
		setIsFinishingAll(true);
		try {
			// Null is a refusal, already shown as a toast; the count is the
			// server's toast on success.
			if (
				(await ShiftApi.finishAllDue({ token: auth.session.token, jobId })) !==
				null
			) {
				refreshDueShifts();
				await handleFetchShift();
			}
		} finally {
			setIsFinishingAll(false);
		}
	}

	/**
	 * Deleting is permanent, so nothing here goes straight to the API.
	 *
	 * Every cancel starts at the confirm, which also takes the reason the
	 * workers are told; a recurring shift then asks which of the series to
	 * cancel (see handleConfirmDelete). Both routes end at the delete
	 * functions below.
	 */
	function handleDeleteShift(shift: ShiftListEmployerType[number]) {
		setCancelReason("");
		setDeleteConfirm(shift);
	}

	function handleDeleteDate(date: string) {
		const shifts = shiftList[date]?.filter(canCancelShift);
		// The group can be gone by the time the modal answers — a refresh in
		// between drops emptied dates from the list.
		if (!shifts?.length) return;

		setCancelReason("");
		setDeleteConfirm(date);
	}

	async function deleteShift(
		shift: ShiftListEmployerType[number],
		recurrenceAction?: RecurrenceAction,
	) {
		if (!auth) return;
		setIsRefreshing(true);
		await ShiftApi.delete({
			shiftId: shift.id,
			token: auth.session.token,
			type: recurrenceAction || "single",
			reason: reasonToSend(),
		});
		await handleRefresh();
	}

	async function deleteDate(date: string, recurrenceAction?: RecurrenceAction) {
		const shifts = shiftList[date]?.filter(canCancelShift);
		if (!shifts?.length) return;
		if (!auth) return;
		setIsRefreshing(true);
		await Promise.all(
			deleteTargets(shifts, recurrenceAction).map((shift) =>
				ShiftApi.delete({
					shiftId: shift.id,
					token: auth.session.token,
					type: recurrenceAction || "single",
					reason: reasonToSend(),
				}),
			),
		);
		await handleRefresh();
	}

	/** Optional: left empty, the workers get a plain "the shift was cancelled". */
	const reasonToSend = () => cancelReason.trim() || undefined;

	/**
	 * After the confirm: a series still has to say how much of it goes, so it
	 * moves on to the recurrence sheet (a date by its key, so the delete
	 * re-enters by group); anything else is cancelled now.
	 */
	async function handleConfirmDelete() {
		const target = deleteConfirm;
		setDeleteConfirm(null);
		if (!target) return;
		const isRecurring =
			typeof target === "string"
				? !!shiftList[target]
						?.filter(canCancelShift)
						.some((shift) => shift.recurrenceId)
				: !!target.recurrenceId;
		if (isRecurring) return setShowRecurrenceDeleteModal(target);
		if (typeof target === "string") await deleteDate(target);
		else await deleteShift(target);
	}

	/**
	 * One request per recurrence for "future" and "all": those delete every
	 * sibling in the series server-side, so a second request for the same
	 * recurrence would target rows that are already gone. "single" still needs
	 * one request per shift, and shifts outside a recurrence always do.
	 */
	function deleteTargets(
		shifts: ShiftListEmployerType,
		recurrenceAction?: RecurrenceAction,
	) {
		if (!recurrenceAction || recurrenceAction === RecurrenceActions.Single)
			return shifts;
		const seen = new Set<string>();
		return shifts.filter((shift) => {
			if (!shift.recurrenceId) return true;
			if (seen.has(shift.recurrenceId)) return false;
			seen.add(shift.recurrenceId);
			return true;
		});
	}

	async function handleRecurrenceAction(recurrenceAction: RecurrenceAction) {
		setShowRecurrenceDeleteModal(null);
		if (!showRecurrenceDeleteModal) return;
		// The confirm (with the reason) came first; this only picks the scope.
		if (typeof showRecurrenceDeleteModal === "string") {
			await deleteDate(showRecurrenceDeleteModal, recurrenceAction);
		} else {
			await deleteShift(showRecurrenceDeleteModal, recurrenceAction);
		}
	}

	const hasGeneralFilters = !!(
		range.startTime ||
		range.endTime ||
		statuses.length ||
		pendingOnly
	);
	const hasPlaceFilters = placeIds.length > 0;
	const hasFilters = hasGeneralFilters || hasPlaceFilters;

	return {
		showFilter,
		setShowFilter,
		showPlaceFilter,
		setShowPlaceFilter,
		range,
		handleRangeChange,
		statuses,
		toggleStatus,
		pendingOnly,
		setPendingOnly: handlePendingOnly,
		handleClearFilters,
		hasFilters,
		hasGeneralFilters,
		hasPlaceFilters,
		hasRange: !!(range.startTime || range.endTime),
		jobId,
		handleRecurrenceAction,
		setShowRecurrenceDeleteModal,
		isLoaded,
		isRefreshing,
		shiftList,
		handleLoadMore,
		isLoadingMore: list.isFetchingNextPage,
		hasMore: list.hasNextPage,
		handleRefresh,
		hasPendingWorker,
		isShiftDue,
		canCancelShift,
		finishingShiftIds,
		handleFinishShift,
		dueCount,
		isFinishingAll,
		isFinishAllConfirmVisible,
		showFinishAllConfirm: () => setIsFinishAllConfirmVisible(true),
		hideFinishAllConfirm: () => setIsFinishAllConfirmVisible(false),
		handleFinishAllDue,
		handleDeleteShift,
		handleDeleteDate,
		showRecurrenceDeleteModal,
		deleteConfirm,
		handleConfirmDelete,
		cancelDelete: () => setDeleteConfirm(null),
		cancelReason,
		setCancelReason,
		jobPlaces,
		placeIds,
		setPlaceIds,
		togglePlace,
	};
}
