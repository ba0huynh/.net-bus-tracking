import dayjs from "dayjs";
import { useRouter } from "expo-router";
import {
	Armchair,
	CalendarCheck2,
	Camera,
	CheckCheck,
	CheckCircle2,
	ChevronRight,
	Clock,
	LogIn,
	LogOut,
	MapPin,
	Zap,
} from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, StyleSheet, TouchableOpacity } from "react-native";
import { shadow } from "@/common/styles/shadow";
import type { ShiftUserStatusType } from "@/common/types/entity.type";
import ShiftNotes from "@/components/shift-notes";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { handleMyShift } from "@/features/shift-list-worker/my-shifts.actions";
import type { ShiftListWorkerItem } from "@/features/shift-list-worker/shift-list-worker.type";
import { useTheme } from "@/hooks/contexts/theme.context";
import DateServices from "@/services/date.service";
import { ConfirmModal } from "./modals/Confirm";
import {
	CheckInOutModal,
	type CheckInOutSubmitData,
} from "./modals/check-in-out-modal";
import ShiftReportButton from "./shift-report-button";
import { Input } from "./ui/input";
import Text from "./ui/text";
import View from "./ui/view";

interface ShiftCardProps {
	shift: ShiftListWorkerItem;
	formatCurrency: (amount: number) => string;
}

export default function ShiftCard({ shift, formatCurrency }: ShiftCardProps) {
	const { t } = useTranslation();
	const { colors } = useTheme();
	const { auth } = useAuth().state;
	const router = useRouter();
	const [isLeaving, setIsLeaving] = useState(false);
	const [isConfirming, setIsConfirming] = useState(false);
	const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);
	/** Why they are leaving — the body of the employer's notification. */
	const [leaveReason, setLeaveReason] = useState("");
	const [showConfirmShift, setShowConfirmShift] = useState(false);

	const [isCheckingIn, setIsCheckingIn] = useState(false);
	const [showCheckInConfirm, setShowCheckInConfirm] = useState(false);
	const [isCheckingOut, setIsCheckingOut] = useState(false);
	const [showCheckOutConfirm, setShowCheckOutConfirm] = useState(false);
	const handle = handleMyShift;

	/**
	 * Whether leaving now leaves a trace — the same rule the server applies, so
	 * the confirmation can say what will happen. See `docs/shift-leave.md`.
	 *
	 * Leaving is always immediate. It is free for a `pending` worker, who was
	 * never taken on, and for anyone before the lock time. After the lock
	 * time it is recorded and the employer is told — and a **null** lock time
	 * means there is no free moment at all, so that is always the case.
	 *
	 * A prediction, not a promise: the lock time can pass between this render
	 * and the tap, and the server decides.
	 */
	const isPending = shift.status === "pending";
	const lockTime = shift.lockTime ? dayjs(shift.lockTime) : null;
	const isBeforeLock = !!lockTime && dayjs().isBefore(lockTime);
	/** "22:00 05/10" — the day too, since a shift can lock the day before. */
	const lockLabel = lockTime?.format("HH:mm DD/MM");
	const leaveDescription = isPending
		? t("components.shiftCard.leavePendingDescription")
		: isBeforeLock
			? t("components.shiftCard.leaveBeforeLockDescription", {
					time: lockLabel,
				})
			: lockLabel
				? t("components.shiftCard.leaveAfterLockDescription", {
						time: lockLabel,
					})
				: t("components.shiftCard.leaveNoLockDescription");
	const isApproved = shift.status === "approved";
	/** Auto-apply signed them up and they have not said yes to it yet. */
	const awaitsAutoApplyAccept = shift.autoApplyStatus === "pending";
	/**
	 * The employer hears about it — a place already given, past the lock time
	 * or with none — so a reason is worth asking for. A free leave tells nobody,
	 * so there is no one to read it.
	 */
	const notifiesEmployer = !isPending && !isBeforeLock;

	const now = Date.now();
	const isConfirmed = shift.status === "confirmed";
	const hasCheckedIn = !!shift.checkedInAt;
	const hasCheckedOut = !!shift.checkedOutAt;
	const checkedInTime = shift.checkedInAt
		? DateServices.format({ template: "time", date: shift.checkedInAt })
		: "";
	const isEnded = now >= shift.endTime.getTime();

	// Check-in opens 30 minutes before shift.startTime until shift.endTime
	const CHECK_IN_WINDOW_MS = 30 * 60 * 1000;
	const checkInOpensAt = new Date(
		shift.startTime.getTime() - CHECK_IN_WINDOW_MS,
	);
	const canCheckIn =
		isConfirmed && !hasCheckedIn && !isEnded && now >= checkInOpensAt.getTime();

	const handleLeaveShift = async () => {
		if (!auth || isLeaving) return;
		setIsLeaving(true);
		await handle({
			shiftId: shift.id,
			action: "leave",
			token: auth.session.token,
			reason: notifiesEmployer ? leaveReason.trim() || undefined : undefined,
		});
		setIsLeaving(false);
		setLeaveReason("");
	};

	/** Saying yes to an auto-application: stops the reminders, nothing else. */
	const handleAcceptAutoApply = async () => {
		if (!auth || isConfirming) return;
		setIsConfirming(true);
		await handle({
			shiftId: shift.id,
			action: "acceptAutoApply",
			token: auth.session.token,
		});
		setIsConfirming(false);
	};

	const handleConfirmShift = async () => {
		if (!auth) return;
		setIsConfirming(true);
		await handle({
			shiftId: shift.id,
			action: "confirm",
			token: auth.session.token,
		});
		setIsConfirming(false);
	};

	const handleCheckInShift = async (data: CheckInOutSubmitData) => {
		if (!auth || isCheckingIn) return;
		setIsCheckingIn(true);
		const ok = await handle({
			shiftId: shift.id,
			action: "checkIn",
			token: auth.session.token,
			userId: auth.user.id,
			medias: data.medias,
			message: data.message,
			location: data.location ?? undefined,
			withoutLocation: data.withoutLocation,
		});
		setIsCheckingIn(false);
		if (ok) {
			setShowCheckInConfirm(false);
		}
		return ok;
	};

	const handleCheckOutShift = async (data: CheckInOutSubmitData) => {
		if (!auth || isCheckingOut) return;
		setIsCheckingOut(true);
		const ok = await handle({
			shiftId: shift.id,
			action: "checkOut",
			token: auth.session.token,
			userId: auth.user.id,
			medias: data.medias,
			message: data.message,
			location: data.location ?? undefined,
			withoutLocation: data.withoutLocation,
		});
		setIsCheckingOut(false);
		if (ok) {
			setShowCheckOutConfirm(false);
		}
		return ok;
	};

	const accent = statusColor(shift.status, colors);

	return (
		<View
			surface="surface"
			style={[styles.card, { borderColor: colors.border }]}
		>
			<TouchableOpacity
				activeOpacity={0.75}
				onPress={() => router.push(`/shifts/${shift.id}`)}
				accessibilityRole="button"
				accessibilityLabel={
					shift.title ||
					t("screens.shiftDetails.title", { defaultValue: "Chi tiết ca làm" })
				}
				style={styles.body}
			>
				{/* When: start, end, and how long — the first thing a worker scans for */}
				<View
					surface="transparent"
					style={[styles.timeColumn, { borderRightColor: accent }]}
				>
					<Text
						style={[styles.timeStart, { color: colors.text }]}
						numberOfLines={1}
					>
						{DateServices.format({ template: "time", date: shift.startTime })}
					</Text>
					<Text variant="muted" style={styles.timeEnd} numberOfLines={1}>
						{DateServices.format({ template: "time", date: shift.endTime })}
					</Text>
				</View>

				<View surface="transparent" style={styles.details}>
					{shift.title && (
						<Text
							style={[styles.title, { color: colors.text }]}
							numberOfLines={2}
						>
							{shift.title}
						</Text>
					)}
					{shift.slotTitle && (
						<View surface="transparent" style={styles.slotRow}>
							<Armchair size={13} color={colors.textMuted} />
							<Text variant="muted" style={styles.slotText} numberOfLines={1}>
								{shift.slotTitle}
							</Text>
						</View>
					)}
					{(shift.place?.name || shift.place?.address) && (
						<View surface="transparent" style={styles.slotRow}>
							<MapPin size={13} color={colors.textMuted} />
							<Text variant="muted" style={styles.slotText} numberOfLines={1}>
								{shift.place.name || shift.place.address}
							</Text>
						</View>
					)}
					<ShiftNotes
						notes={shift.notes}
						numberOfLines={2}
						style={styles.notes}
					/>
					<View surface="transparent" style={styles.metaRow}>
						<View surface="transparent" style={styles.badges}>
							{shift.status && <StatusBadge status={shift.status} />}
							{shift.autoApplyStatus && <AutoAppliedBadge />}
							{hasCheckedOut ? (
								<CheckedOutBadge time={shift.checkedOutAt} />
							) : hasCheckedIn ? (
								<CheckedInBadge time={shift.checkedInAt} />
							) : shift.requiresCheckIn ? (
								<CheckInBadge />
							) : null}
						</View>
						{shift.paymentAmount != null && (
							<Text style={[styles.pay, { color: colors.success }]}>
								{shift.maxPaymentAmount != null &&
								shift.maxPaymentAmount > shift.paymentAmount
									? `${formatCurrency(shift.paymentAmount)} - ${formatCurrency(shift.maxPaymentAmount)}`
									: formatCurrency(shift.paymentAmount)}
							</Text>
						)}
					</View>
				</View>
			</TouchableOpacity>

			{/* The one thing waiting on the worker gets the only filled button.
          Approved by the employer: confirming is all that is left, and it
          accepts an auto-application along with it, so it is the only button
          even for a shift auto-apply made. */}
			{isApproved && (
				<>
					<ConfirmShiftButton
						isConfirming={isConfirming}
						onPress={() => setShowConfirmShift(true)}
					/>
					<ConfirmModal
						visible={showConfirmShift}
						variant="default"
						title={t("components.shiftCard.confirmShiftTitle")}
						description={t("components.shiftCard.confirmShiftModalDescription")}
						onConfirm={() => {
							setShowConfirmShift(false);
							handleConfirmShift();
						}}
						onCancel={() => setShowConfirmShift(false)}
					/>
				</>
			)}

			{/* Auto-applied and not yet accepted, with nothing to confirm yet: the
          employer has not decided (pending), or there was nothing to decide
          (confirmed straight away). Accepting stops the reminders. */}
			{!isApproved && awaitsAutoApplyAccept && (
				<ConfirmShiftButton
					isConfirming={isConfirming}
					onPress={handleAcceptAutoApply}
					labelKey="acceptAutoApplyButton"
					descriptionKey={
						isPending
							? "autoAppliedWaitingEmployerDescription"
							: "autoAppliedConfirmedDescription"
					}
				/>
			)}

			{/* Confirmed shift: Check-in button when within check-in window */}
			{isConfirmed && !hasCheckedIn && canCheckIn && (
				<>
					<CheckInActionButton
						isCheckingIn={isCheckingIn}
						onPress={() => setShowCheckInConfirm(true)}
					/>
					<CheckInOutModal
						visible={showCheckInConfirm}
						mode="checkIn"
						onSubmit={handleCheckInShift}
						onClose={() => setShowCheckInConfirm(false)}
					/>
				</>
			)}

			{/* Confirmed shift: Notice when check-in is not yet open */}
			{isConfirmed && !hasCheckedIn && !canCheckIn && !isEnded && (
				<View surface="transparent" style={styles.noticeWrap}>
					<Clock size={13} color={colors.textMuted} />
					<Text variant="muted" style={styles.noticeText}>
						{t("components.shiftCard.checkInOpensAt", {
							time: DateServices.format({
								template: "time",
								date: checkInOpensAt,
							}),
						})}
					</Text>
				</View>
			)}

			{/* Confirmed shift: Checked-in status notice */}
			{isConfirmed && hasCheckedIn && !hasCheckedOut && !isEnded && (
				<View
					surface="transparent"
					style={[
						styles.statusNotice,
						{
							backgroundColor: colors.primary + "10",
							borderColor: colors.primary + "26",
						},
					]}
				>
					<CheckCircle2 size={15} color={colors.primary} />
					<Text style={[styles.statusNoticeText, { color: colors.primary }]}>
						{t("components.shiftCard.checkedInStatusHint", {
							time: checkedInTime,
						})}
					</Text>
				</View>
			)}

			{/* Secondary actions, quieter: the job, report, checkout, and leaving */}
			<View
				surface="transparent"
				style={[styles.footer, { borderTopColor: colors.border }]}
			>
				<View surface="transparent" style={styles.footerLeftActions}>
					<TouchableOpacity
						style={styles.footerLink}
						onPress={() => router.push(`/shifts/${shift.id}`)}
						activeOpacity={0.7}
						accessibilityRole="button"
					>
						<CalendarCheck2 size={15} color={colors.primary} />
						<Text style={[styles.footerLinkText, { color: colors.primary }]}>
							{t("screens.shiftDetails.titleShort", {
								defaultValue: "Chi tiết ca",
							})}
						</Text>
						<ChevronRight size={14} color={colors.primary} />
					</TouchableOpacity>
				</View>

				<View surface="transparent" style={styles.footerRightActions}>
					{/* Report: only appears after check-in */}
					{hasCheckedIn && !isEnded && <ShiftReportButton shiftId={shift.id} />}

					{/* Check-out: only appears after check-in, and not checked out yet */}
					{hasCheckedIn && !hasCheckedOut && !isEnded && (
						<CheckOutButton
							isCheckingOut={isCheckingOut}
							onPress={() => setShowCheckOutConfirm(true)}
						/>
					)}

					{shift.status && !hasCheckedIn && (
						<LeaveButton
							isLeaving={isLeaving}
							onPress={() => setShowLeaveConfirm(true)}
						/>
					)}
				</View>
			</View>

			<CheckInOutModal
				visible={showCheckOutConfirm}
				mode="checkOut"
				onSubmit={handleCheckOutShift}
				onClose={() => setShowCheckOutConfirm(false)}
			/>

			<ConfirmModal
				visible={showLeaveConfirm}
				variant="destructive"
				title={t("components.shiftCard.leaveShiftTitle")}
				description={leaveDescription}
				onConfirm={() => {
					setShowLeaveConfirm(false);
					handleLeaveShift();
				}}
				onCancel={() => setShowLeaveConfirm(false)}
			>
				{notifiesEmployer && (
					<View surface="transparent" style={styles.reasonField}>
						<Text style={styles.reasonLabel}>
							{t("components.shiftCard.leaveReasonLabel")}
						</Text>
						<Input
							value={leaveReason}
							onChangeText={setLeaveReason}
							placeholder={t("components.shiftCard.leaveReasonPlaceholder")}
							textarea={3}
							maxRows={5}
							maxLength={500}
						/>
					</View>
				)}
			</ConfirmModal>
		</View>
	);
}

// ─── Sub-Components ──────────────────────────────────────────────────────────

/** The status's colour: the time column's edge matches the badge. */
function statusColor(
	status: ShiftUserStatusType | null | undefined,
	colors: ReturnType<typeof useTheme>["colors"],
) {
	switch (status) {
		case "approved":
			return colors.success;
		case "confirmed":
			return colors.primary;
		case "pending":
			return colors.warning;
		default:
			return colors.border;
	}
}

function ConfirmShiftButton({
	isConfirming,
	onPress,
	labelKey = "confirmShiftButton",
	descriptionKey = "confirmShiftDescription",
}: {
	isConfirming: boolean;
	onPress: () => void;
	labelKey?: string;
	descriptionKey?: string;
}) {
	const { t } = useTranslation();
	const { colors } = useTheme();
	return (
		<View surface="transparent" style={styles.primaryWrap}>
			<TouchableOpacity
				style={[
					styles.primaryButton,
					{ backgroundColor: isConfirming ? colors.border : colors.success },
				]}
				onPress={onPress}
				disabled={isConfirming}
				activeOpacity={0.85}
				accessibilityRole="button"
			>
				{isConfirming ? (
					<ActivityIndicator size="small" color="#fff" />
				) : (
					<View surface="transparent" style={styles.primaryInner}>
						<CalendarCheck2 size={17} color="#fff" />
						<Text style={styles.primaryText}>
							{t(`components.shiftCard.${labelKey}`)}
						</Text>
					</View>
				)}
			</TouchableOpacity>
			<Text variant="muted" style={styles.primaryHint}>
				{t(`components.shiftCard.${descriptionKey}`)}
			</Text>
		</View>
	);
}

function LeaveButton({
	isLeaving,
	onPress,
}: {
	isLeaving: boolean;
	onPress: () => void;
}) {
	const { t } = useTranslation();
	const { colors } = useTheme();
	return (
		<TouchableOpacity
			style={[styles.footerAction, { borderColor: colors.danger + "55" }]}
			onPress={onPress}
			disabled={isLeaving}
			activeOpacity={0.7}
			accessibilityRole="button"
		>
			{isLeaving ? (
				<ActivityIndicator size="small" color={colors.danger} />
			) : (
				<>
					<LogOut size={14} color={colors.danger} />
					<Text style={[styles.footerActionText, { color: colors.danger }]}>
						{t("components.shiftCard.leaveShift")}
					</Text>
				</>
			)}
		</TouchableOpacity>
	);
}

/** Marks a shift auto-apply signed the worker up for, whatever its status. */
function AutoAppliedBadge() {
	const { t } = useTranslation();
	const { colors } = useTheme();
	return (
		<View
			surface="transparent"
			style={[styles.statusBadge, { backgroundColor: colors.primary + "1F" }]}
		>
			<Zap size={11} color={colors.primary} />
			<Text style={[styles.statusText, { color: colors.primary }]}>
				{t("components.shiftCard.autoAppliedBadge")}
			</Text>
		</View>
	);
}

/**
 * The job asks workers to check in and out in the app — shown up front, so it
 * is known before the day rather than discovered on arrival.
 */
function CheckInBadge() {
	const { t } = useTranslation();
	const { colors } = useTheme();
	return (
		<View
			surface="transparent"
			style={[styles.statusBadge, { backgroundColor: colors.warning + "1F" }]}
		>
			<Camera size={11} color={colors.warning} />
			<Text style={[styles.statusText, { color: colors.warning }]}>
				{t("components.shiftCard.checkInBadge")}
			</Text>
		</View>
	);
}

function CheckedInBadge({ time }: { time: Date | null | undefined }) {
	const { t } = useTranslation();
	const { colors } = useTheme();
	const timeStr = time
		? DateServices.format({ template: "time", date: time })
		: "";
	return (
		<View
			surface="transparent"
			style={[styles.statusBadge, { backgroundColor: colors.success + "1F" }]}
		>
			<CheckCircle2 size={11} color={colors.success} />
			<Text style={[styles.statusText, { color: colors.success }]}>
				{t("components.shiftCard.checkedInBadge", { time: timeStr })}
			</Text>
		</View>
	);
}

function CheckedOutBadge({ time }: { time: Date | null | undefined }) {
	const { t } = useTranslation();
	const { colors } = useTheme();
	const timeStr = time
		? DateServices.format({ template: "time", date: time })
		: "";
	return (
		<View
			surface="transparent"
			style={[styles.statusBadge, { backgroundColor: colors.border + "60" }]}
		>
			<CheckCheck size={11} color={colors.textMuted} />
			<Text style={[styles.statusText, { color: colors.textMuted }]}>
				{t("components.shiftCard.checkedOutBadge", { time: timeStr })}
			</Text>
		</View>
	);
}

function CheckInActionButton({
	isCheckingIn,
	onPress,
}: {
	isCheckingIn: boolean;
	onPress: () => void;
}) {
	const { t } = useTranslation();
	const { colors } = useTheme();
	return (
		<View surface="transparent" style={styles.primaryWrap}>
			<TouchableOpacity
				style={[
					styles.primaryButton,
					{ backgroundColor: isCheckingIn ? colors.border : colors.primary },
				]}
				onPress={onPress}
				disabled={isCheckingIn}
				activeOpacity={0.85}
				accessibilityRole="button"
			>
				{isCheckingIn ? (
					<ActivityIndicator size="small" color="#fff" />
				) : (
					<View surface="transparent" style={styles.primaryInner}>
						<LogIn size={17} color="#fff" />
						<Text style={styles.primaryText}>
							{t("components.shiftCard.checkInButton")}
						</Text>
					</View>
				)}
			</TouchableOpacity>
			<Text variant="muted" style={styles.primaryHint}>
				{t("components.shiftCard.checkInDescription")}
			</Text>
		</View>
	);
}

function CheckOutButton({
	isCheckingOut,
	onPress,
}: {
	isCheckingOut: boolean;
	onPress: () => void;
}) {
	const { t } = useTranslation();
	const { colors } = useTheme();
	return (
		<TouchableOpacity
			style={[
				styles.footerAction,
				{
					borderColor: colors.primary,
					backgroundColor: colors.primary + "14",
				},
			]}
			onPress={onPress}
			disabled={isCheckingOut}
			activeOpacity={0.7}
			accessibilityRole="button"
		>
			{isCheckingOut ? (
				<ActivityIndicator size="small" color={colors.primary} />
			) : (
				<>
					<LogOut size={13} color={colors.primary} />
					<Text style={[styles.footerActionText, { color: colors.primary }]}>
						{t("components.shiftCard.checkOutButton")}
					</Text>
				</>
			)}
		</TouchableOpacity>
	);
}

function StatusBadge({ status }: { status: ShiftUserStatusType }) {
	const { t } = useTranslation();
	const { colors } = useTheme();
	const tone = statusColor(status, colors);
	const label: Record<ShiftUserStatusType, string> = {
		pending: t("components.shiftCard.statusPending"),
		approved: t("components.shiftCard.statusApproved"),
		confirmed: t("components.shiftCard.statusConfirmed"),
	};

	return (
		<View
			surface="transparent"
			style={[styles.statusBadge, { backgroundColor: tone + "1F" }]}
		>
			<View
				surface="transparent"
				style={[styles.statusDot, { backgroundColor: tone }]}
			/>
			<Text style={[styles.statusText, { color: tone }]}>{label[status]}</Text>
		</View>
	);
}

const styles = StyleSheet.create({
	notes: { marginTop: 4 },
	reasonField: { gap: 6 },
	reasonLabel: { fontSize: 13, fontWeight: "600" },
	card: {
		borderRadius: 16,
		borderWidth: 1,
		overflow: "hidden",
		...shadow({
			color: "#000",
			offsetX: 0,
			offsetY: 1,
			opacity: 0.05,
			blur: 3,
		}),
	},
	body: { flexDirection: "row", padding: 14, gap: 14 },
	timeColumn: {
		// A floor, not a width: the column grows to fit its text. Fixed at 58 it
		// left 45 for the time, which the phone's font overran — "19:00" broke
		// onto a second line. The floor keeps the bars of a list in one line.
		minWidth: 64,
		flexShrink: 0,
		borderRightWidth: 3,
		paddingRight: 10,
		alignItems: "flex-start",
		justifyContent: "center",
	},
	timeStart: { fontSize: 17, fontWeight: "800" },
	timeEnd: { fontSize: 13, fontWeight: "600" },
	details: { flex: 1, gap: 6, justifyContent: "center" },
	title: { fontSize: 15, fontWeight: "700", lineHeight: 20 },
	slotRow: { flexDirection: "row", alignItems: "center", gap: 5 },
	slotText: { fontSize: 13, flexShrink: 1 },
	metaRow: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		gap: 8,
		flexWrap: "wrap",
	},
	pay: { fontSize: 15, fontWeight: "800" },
	statusBadge: {
		flexDirection: "row",
		alignItems: "center",
		gap: 5,
		paddingHorizontal: 8,
		paddingVertical: 3,
		borderRadius: 999,
	},
	badges: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
		flexWrap: "wrap",
		flexShrink: 1,
	},
	statusDot: { width: 6, height: 6, borderRadius: 3 },
	statusText: { fontSize: 12, fontWeight: "700" },
	leaveBanner: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
		paddingVertical: 8,
		paddingHorizontal: 14,
	},
	leaveBannerTitle: { fontSize: 13, fontWeight: "700" },
	leaveBannerStatus: { fontSize: 13, fontWeight: "500", flex: 1 },
	leaveBannerTarget: { fontSize: 12, maxWidth: 100 },
	primaryWrap: { paddingHorizontal: 14, paddingBottom: 12, gap: 6 },
	primaryButton: {
		height: 44,
		borderRadius: 12,
		alignItems: "center",
		justifyContent: "center",
	},
	primaryInner: { flexDirection: "row", alignItems: "center", gap: 8 },
	primaryText: { color: "#fff", fontWeight: "700", fontSize: 15 },
	primaryHint: { fontSize: 12, textAlign: "center", lineHeight: 16 },
	noticeWrap: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
		paddingHorizontal: 14,
		paddingBottom: 12,
	},
	noticeText: {
		fontSize: 12,
		lineHeight: 16,
	},
	statusNotice: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		marginHorizontal: 14,
		marginBottom: 12,
		paddingHorizontal: 12,
		paddingVertical: 8,
		borderRadius: 10,
		borderWidth: 1,
	},
	statusNoticeText: {
		fontSize: 12,
		fontWeight: "600",
		flex: 1,
		lineHeight: 16,
	},
	footer: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		gap: 8,
		paddingHorizontal: 14,
		paddingVertical: 10,
		borderTopWidth: 1,
	},
	footerLeftActions: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		flexWrap: "wrap",
		flexShrink: 1,
	},
	footerLink: {
		flexDirection: "row",
		alignItems: "center",
		gap: 5,
		paddingVertical: 4,
	},
	footerLinkText: { fontSize: 13, fontWeight: "600" },
	footerRightActions: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		flexWrap: "wrap",
		justifyContent: "flex-end",
	},
	footerAction: {
		flexDirection: "row",
		alignItems: "center",
		gap: 5,
		paddingHorizontal: 10,
		height: 30,
		borderRadius: 999,
		borderWidth: 1,
		flexShrink: 1,
	},
	footerActionText: { fontSize: 12, fontWeight: "600" },
});
