import { useState } from "react";
import Toast from "react-native-toast-message";
import type { CheckInOutSubmitData } from "@/components/modals/check-in-out-modal";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { handleMyShift } from "@/features/shift-list-worker/my-shifts.actions";
import { refreshMyShifts } from "@/features/shift-list-worker/my-shifts.keys";
import {
	invalidateShiftDetailWorker,
	useShiftDetailWorker,
} from "./shift-detail-worker.query";

export default function useShiftDetailWorkerView(shiftId: string) {
	const {
		state: { auth },
		token,
	} = useAuth();
	const query = useShiftDetailWorker(shiftId);
	const [isRefreshing, setIsRefreshing] = useState(false);

	const [isCheckingIn, setIsCheckingIn] = useState(false);
	const [showCheckInModal, setShowCheckInModal] = useState(false);

	const [isCheckingOut, setIsCheckingOut] = useState(false);
	const [showCheckOutModal, setShowCheckOutModal] = useState(false);

	const [isConfirming, setIsConfirming] = useState(false);
	const [showConfirmModal, setShowConfirmModal] = useState(false);

	const [isLeaving, setIsLeaving] = useState(false);
	const [showLeaveModal, setShowLeaveModal] = useState(false);
	const [leaveReason, setLeaveReason] = useState("");

	const data = query.data;
	const shift = data?.shift;
	const worker = data?.worker;
	const job = data?.job;
	const reports = data?.reports ?? [];
	const bankAccount = data?.bankAccount;

	const handleRefresh = async () => {
		setIsRefreshing(true);
		try {
			await Promise.all([query.refetch(), refreshMyShifts()]);
		} finally {
			setIsRefreshing(false);
		}
	};

	const handleConfirmShift = async () => {
		if (!token || isConfirming) return;
		setIsConfirming(true);
		try {
			const ok = await handleMyShift({
				shiftId,
				action: "confirm",
				token,
			});
			if (ok) {
				setShowConfirmModal(false);
				await Promise.all([
					invalidateShiftDetailWorker(shiftId),
					refreshMyShifts(),
				]);
			}
		} finally {
			setIsConfirming(false);
		}
	};

	const handleAcceptAutoApply = async () => {
		if (!token || isConfirming) return;
		setIsConfirming(true);
		try {
			const ok = await handleMyShift({
				shiftId,
				action: "acceptAutoApply",
				token,
			});
			if (ok) {
				await Promise.all([
					invalidateShiftDetailWorker(shiftId),
					refreshMyShifts(),
				]);
			}
		} finally {
			setIsConfirming(false);
		}
	};

	const handleCheckIn = async (submitData: CheckInOutSubmitData) => {
		if (!token || !auth || isCheckingIn) return false;
		setIsCheckingIn(true);
		try {
			const ok = await handleMyShift({
				shiftId,
				action: "checkIn",
				token,
				userId: auth.user.id,
				medias: submitData.medias,
				message: submitData.message,
				location: submitData.location ?? undefined,
				withoutLocation: submitData.withoutLocation,
			});
			if (ok) {
				setShowCheckInModal(false);
				await Promise.all([
					invalidateShiftDetailWorker(shiftId),
					refreshMyShifts(),
				]);
			}
			return ok;
		} finally {
			setIsCheckingIn(false);
		}
	};

	const handleCheckOut = async (submitData: CheckInOutSubmitData) => {
		if (!token || !auth || isCheckingOut) return false;
		setIsCheckingOut(true);
		try {
			const ok = await handleMyShift({
				shiftId,
				action: "checkOut",
				token,
				userId: auth.user.id,
				medias: submitData.medias,
				message: submitData.message,
				location: submitData.location ?? undefined,
				withoutLocation: submitData.withoutLocation,
			});
			if (ok) {
				setShowCheckOutModal(false);
				await Promise.all([
					invalidateShiftDetailWorker(shiftId),
					refreshMyShifts(),
				]);
			}
			return ok;
		} finally {
			setIsCheckingOut(false);
		}
	};

	const handleLeave = async () => {
		if (!token || isLeaving) return;
		setIsLeaving(true);
		try {
			const ok = await handleMyShift({
				shiftId,
				action: "leave",
				token,
				reason: leaveReason.trim() || undefined,
			});
			if (ok) {
				setShowLeaveModal(false);
				setLeaveReason("");
				await Promise.all([
					invalidateShiftDetailWorker(shiftId),
					refreshMyShifts(),
				]);
			}
		} finally {
			setIsLeaving(false);
		}
	};

	// Check-in timing calculations
	const now = new Date();
	const startTime = shift?.startTime ? new Date(shift.startTime) : null;
	const endTime = shift?.endTime ? new Date(shift.endTime) : null;
	const checkInOpensAt = startTime
		? new Date(startTime.getTime() - 30 * 60 * 1000)
		: null;
	const isEnded = endTime ? now >= endTime : false;
	const canCheckIn =
		checkInOpensAt && endTime ? now >= checkInOpensAt && !isEnded : false;
	const hasCheckedIn = !!worker?.checkedInAt;
	const hasCheckedOut = !!worker?.checkedOutAt;

	return {
		auth,
		shiftId,
		query,
		data,
		shift,
		job,
		worker,
		reports,
		bankAccount,
		isRefreshing,
		handleRefresh,
		// Actions & loaders
		isCheckingIn,
		showCheckInModal,
		setShowCheckInModal,
		handleCheckIn,
		isCheckingOut,
		showCheckOutModal,
		setShowCheckOutModal,
		handleCheckOut,
		isConfirming,
		showConfirmModal,
		setShowConfirmModal,
		handleConfirmShift,
		handleAcceptAutoApply,
		isLeaving,
		showLeaveModal,
		setShowLeaveModal,
		leaveReason,
		setLeaveReason,
		handleLeave,
		// Timing states
		canCheckIn,
		hasCheckedIn,
		hasCheckedOut,
		isEnded,
		checkInOpensAt,
	};
}
