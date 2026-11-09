import dayjs from "dayjs";
import { useRouter } from "expo-router";
import {
	AlertCircle,
	ArrowRight,
	Banknote,
	Calendar,
	CalendarCheck2,
	CheckCircle2,
	Clock,
	ExternalLink,
	FileText,
	Info,
	LogOut,
	MapPin,
	ShieldAlert,
	ShieldCheck,
	Users,
	X,
	Zap,
} from "lucide-react-native";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
	ActivityIndicator,
	Linking,
	Modal,
	Pressable,
	ScrollView,
	StyleSheet,
	TouchableOpacity,
} from "react-native";
import { shadow } from "@/common/styles/shadow";
import {
	type ShiftUserExitType,
	ShiftUserExitTypes,
	ShiftUserStatusTypes,
} from "@/common/types/entity.type";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import BottomSheet from "@/components/bottom-sheet";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { leaveJobShift } from "@/features/job/job-detail-worker.actions";
import { Input } from "@/components/ui/input";
import { useResponsive } from "@/hooks/responsive.hook";
import { useTheme } from "@/hooks/contexts/theme.context";
import DateServices from "@/services/date.service";
import NumberService from "@/services/Number";
import { isValidPlaceName } from "@/services/Place";
import type {
	JobDetailWorkerType,
	WorkerShiftType,
} from "@/features/job/types/job-detail-worker.type";
import { useShiftDetailWorker } from "@/views/shift-detail-worker/shift-detail-worker.query";

type Shift = WorkerShiftType;
type Colors = ReturnType<typeof useTheme>["colors"];

interface ShiftDetailModalProps {
	visible: boolean;
	shift: Shift | null;
	job: JobDetailWorkerType;
	onClose: () => void;
	onApply: (shift?: Shift) => Promise<void> | void;
	onProcessShift: (shiftId: string, shift?: Shift) => Promise<void> | void;
	isShiftProcessing: (shiftId: string) => boolean;
}

function calculateDuration(start: string, end: string) {
	const hours =
		Math.abs(new Date(end).getTime() - new Date(start).getTime()) / 36e5;
	return hours.toFixed(1);
}

function exitTone(exit: ShiftUserExitType, colors: Colors) {
	switch (exit) {
		case ShiftUserExitTypes.Kicked:
			return colors.danger;
		default:
			return colors.textMuted;
	}
}

export default function ShiftDetailModal({
	visible,
	shift,
	job,
	onClose,
	onApply,
	onProcessShift,
	isShiftProcessing,
}: ShiftDetailModalProps) {
	const { t } = useTranslation();
	const { colors } = useTheme();
	const { isDesktop } = useResponsive();
	const router = useRouter();
	const {
		state: { auth },
		showAuthModal,
	} = useAuth();
	const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);
	const [leaveReason, setLeaveReason] = useState("");
	const [isLeaving, setIsLeaving] = useState(false);

	useEffect(() => {
		if (!visible) {
			setShowLeaveConfirm(false);
			setLeaveReason("");
			setIsLeaving(false);
		}
	}, [visible]);

	// Fetch deeper shift detail & shift_user relation if available
	const detailQuery = useShiftDetailWorker(shift?.id ?? "");
	const detailData = detailQuery.data;
	const workerRelation = detailData?.worker;

	if (!shift) return null;

	const isOwnJob = auth?.user.id === job.employer.id;
	const isProcessing = isShiftProcessing(shift.id);

	// An exit ends the worker's active relationship even when the historical
	// row still carries its former approved/confirmed status.
	const effectiveStatus = (
		shift.exit ? null : (workerRelation?.status ?? shift.status)
	) as string | null;
	const isConfirmed = effectiveStatus === ShiftUserStatusTypes.Confirmed;
	const isApproved = effectiveStatus === ShiftUserStatusTypes.Approved;
	const isPending = effectiveStatus === ShiftUserStatusTypes.Pending;
	const isCancelled = effectiveStatus === "cancelled";
	const canLeave =
		!shift.exit &&
		!workerRelation?.checkedInAt &&
		(isPending || isApproved || isConfirmed);
	const lockTime = shift.lockTime ? dayjs(shift.lockTime) : null;
	const isBeforeLock = !!lockTime && dayjs().isBefore(lockTime);
	const notifiesEmployer = !isPending && !isBeforeLock;

	const isFull =
		!!shift.numberOfWorkers &&
		shift.currentWorkerCount >= shift.numberOfWorkers;

	const placeName = shift.place?.name;
	const placeAddress = shift.place?.address;
	const hasPlace = !!placeName || !!placeAddress;
	const listedPlacesCount = job.places?.length ?? 0;
	const placesCount =
		listedPlacesCount > 0
			? listedPlacesCount
			: Array.isArray(job.place)
				? job.place.length
				: job.place
					? 1
					: 0;
	const hasMultiplePlaces = placesCount > 1;

	const isPast = new Date(shift.endTime).getTime() < Date.now();

	const handleOpenMap = () => {
		const query = placeAddress || placeName;
		if (query) {
			const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
			Linking.openURL(url);
		}
	};

	const handleActionPress = async () => {
		if (!auth) {
			onClose();
			showAuthModal();
			return;
		}

		if (isConfirmed) {
			onClose();
			router.push(`/shifts/${shift.id}`);
			return;
		}
		if (isApproved) {
			await onProcessShift(shift.id, {
				...shift,
				status: ShiftUserStatusTypes.Approved,
			});
			return;
		}

		if (job.status === null) {
			onClose();
			await onApply(shift);
		} else {
			await onProcessShift(
				shift.id,
				shift.exit ? { ...shift, status: null } : shift,
			);
		}
	};

	const handleLeave = async () => {
		if (!auth || isLeaving || !canLeave) return;
		setIsLeaving(true);
		try {
			await leaveJobShift({
				shiftId: shift.id,
				token: auth.session.token,
				jobId: job.id,
				reason: notifiesEmployer ? leaveReason.trim() || undefined : undefined,
			});
			onClose();
		} finally {
			setIsLeaving(false);
		}
	};

	const renderStatusBanner = () => {
		if (shift.exit && shift.exit !== ShiftUserExitTypes.Denied) {
			const tone = exitTone(shift.exit, colors);
			return (
				<View
					surface="transparent"
					style={[
						styles.banner,
						{
							backgroundColor: tone + "14",
							borderColor: tone + "30",
						},
					]}
				>
					<AlertCircle size={18} color={tone} />
					<View surface="transparent" style={styles.exitBannerContent}>
						<Text
							style={[
								styles.bannerTitle,
								styles.exitBannerTitle,
								{ color: tone },
							]}
						>
							{t(`screens.jobDetail.shiftExit.${shift.exit}`, {
								defaultValue:
									shift.exit === ShiftUserExitTypes.Kicked
										? "Bạn đã bị loại khỏi ca này"
										: "Bạn đã rời khỏi ca làm này",
							})}
						</Text>
						{!!shift.exitAt && (
							<Text variant="muted" style={styles.bannerDate} numberOfLines={1}>
								{DateServices.format({
									template: "date",
									date: shift.exitAt,
								})}{" "}
								{DateServices.format({
									template: "time",
									date: shift.exitAt,
								})}
							</Text>
						)}
					</View>
				</View>
			);
		}

		if (isConfirmed) {
			return (
				<View
					surface="transparent"
					style={[
						styles.banner,
						{
							backgroundColor: colors.primary + "14",
							borderColor: colors.primary + "30",
						},
					]}
				>
					<CheckCircle2 size={18} color={colors.primary} />
					<View surface="transparent" style={styles.bannerContent}>
						<Text style={[styles.bannerTitle, { color: colors.primary }]}>
							{isPast
								? t("screens.shiftModal.completedBannerTitle", {
										defaultValue: "Ca làm việc đã hoàn thành",
									})
								: t("screens.shiftModal.confirmedBannerTitle", {
										defaultValue: "Bạn đã được xác nhận vào ca làm này",
									})}
						</Text>
						{isPast && (
							<Text variant="muted" style={styles.bannerSubtitle}>
								{t("screens.shiftModal.completedBannerSubtitle", {
									defaultValue: "Bạn đã tham gia và hoàn thành ca làm.",
								})}
							</Text>
						)}
					</View>
				</View>
			);
		}

		if (isApproved) {
			return (
				<View
					surface="transparent"
					style={[
						styles.banner,
						{
							backgroundColor: colors.success + "14",
							borderColor: colors.success + "30",
						},
					]}
				>
					<CheckCircle2 size={18} color={colors.success} />
					<View surface="transparent" style={styles.bannerContent}>
						<Text style={[styles.bannerTitle, { color: colors.success }]}>
							{t("screens.shiftModal.approvedBannerTitle", {
								defaultValue: "Đã duyệt ứng tuyển",
							})}
						</Text>
						<Text variant="muted" style={styles.bannerSubtitle}>
							{t("screens.shiftModal.approvedBannerSubtitle", {
								defaultValue:
									"Hồ sơ ứng tuyển của bạn đã được nhà tuyển dụng chấp thuận.",
							})}
						</Text>
					</View>
				</View>
			);
		}

		if (isPending) {
			return (
				<View
					surface="transparent"
					style={[
						styles.banner,
						{
							backgroundColor: colors.warning + "14",
							borderColor: colors.warning + "30",
						},
					]}
				>
					<Clock size={18} color={colors.warning} />
					<View surface="transparent" style={styles.bannerContent}>
						<Text style={[styles.bannerTitle, { color: colors.warning }]}>
							{t("screens.shiftModal.pendingBannerTitle", {
								defaultValue: "Đang chờ nhà tuyển dụng xét duyệt",
							})}
						</Text>
						<Text variant="muted" style={styles.bannerSubtitle}>
							{t("screens.shiftModal.pendingBannerSubtitle", {
								defaultValue:
									"Hồ sơ của bạn đã được gửi, bạn sẽ nhận được thông báo khi được duyệt.",
							})}
						</Text>
					</View>
				</View>
			);
		}

		if (isCancelled) {
			return (
				<View
					surface="transparent"
					style={[
						styles.banner,
						{
							backgroundColor: colors.danger + "14",
							borderColor: colors.danger + "30",
						},
					]}
				>
					<AlertCircle size={18} color={colors.danger} />
					<View surface="transparent" style={styles.bannerContent}>
						<Text style={[styles.bannerTitle, { color: colors.danger }]}>
							{t("screens.shiftModal.cancelledBannerTitle", {
								defaultValue: "Ca làm đã bị huỷ",
							})}
						</Text>
					</View>
				</View>
			);
		}

		if (isFull) {
			return (
				<View
					surface="transparent"
					style={[
						styles.banner,
						{
							backgroundColor: colors.border + "30",
							borderColor: colors.border,
						},
					]}
				>
					<Users size={18} color={colors.textMuted} />
					<View surface="transparent" style={styles.bannerContent}>
						<Text style={[styles.bannerTitle, { color: colors.textMuted }]}>
							{t("screens.shiftModal.shiftFullBannerTitle", {
								defaultValue: "Ca làm việc đã đủ người",
							})}
						</Text>
						<Text variant="muted" style={styles.bannerSubtitle}>
							{t("screens.shiftModal.shiftFullBannerSubtitle", {
								defaultValue: "Bạn vẫn có thể ứng tuyển dự phòng.",
							})}
						</Text>
					</View>
				</View>
			);
		}

		return null;
	};

	const renderContent = (isSheet = false) => (
		<ScrollView
			style={isSheet ? styles.sheetScrollArea : styles.scrollArea}
			contentContainerStyle={styles.scrollContent}
			showsVerticalScrollIndicator={false}
		>
			{/* Status Banner */}
			{renderStatusBanner()}

			{/* Urgent Indicator */}
			{shift.isUrgent && (
				<View
					surface="transparent"
					style={[
						styles.urgentBox,
						{
							backgroundColor: colors.danger + "12",
							borderColor: colors.danger + "30",
						},
					]}
				>
					<Zap size={15} color={colors.danger} fill={colors.danger} />
					<Text style={[styles.urgentBoxText, { color: colors.danger }]}>
						{new Date(shift.startTime).getTime() <= Date.now()
							? t("screens.shiftModal.urgentInProgress", {
									defaultValue: "Cần tuyển gấp (Đang trong giờ làm)",
								})
							: t("screens.shiftModal.urgentNeeded", {
									defaultValue: "Cần tuyển gấp cho ca này",
								})}
					</Text>
				</View>
			)}

			{/* Single block containing all shift details */}
			<View surface="surface" style={styles.singleBlock}>
				{/* Section: Time & Schedule */}
				<View surface="transparent" style={styles.sectionInner}>
					<View surface="transparent" style={styles.sectionHeader}>
						<Calendar size={16} color={colors.primary} />
						<Text style={[styles.sectionTitle, { color: colors.text }]}>
							{t("screens.shiftModal.timeSectionTitle", {
								defaultValue: "Thời gian & Lịch làm",
							})}
						</Text>
					</View>

					<View surface="transparent" style={styles.rowItem}>
						<Text variant="muted" style={styles.rowLabel}>
							{t("screens.shiftModal.workDate", {
								defaultValue: "Ngày làm việc",
							})}
						</Text>
						<Text style={[styles.rowValueBold, { color: colors.text }]}>
							{DateServices.format({
								template: "date",
								date: shift.startTime,
								formatOptions: {
									weekday: "long",
									day: "2-digit",
									month: "2-digit",
									year: "numeric",
								},
							})}
						</Text>
					</View>

					<View surface="transparent" style={styles.rowItem}>
						<Text variant="muted" style={styles.rowLabel}>
							{t("screens.shiftModal.timeSlot", {
								defaultValue: "Khung giờ",
							})}
						</Text>
						<View surface="transparent" style={styles.timeValRow}>
							<Clock size={14} color={colors.textMuted} />
							<Text style={[styles.rowValueBold, { color: colors.text }]}>
								{DateServices.format({
									template: "time",
									date: shift.startTime,
								})}{" "}
								–{" "}
								{DateServices.format({
									template: "time",
									date: shift.endTime,
								})}
							</Text>
							<View
								surface="transparent"
								style={[
									styles.durationTag,
									{ backgroundColor: colors.primary + "14" },
								]}
							>
								<Text
									style={[styles.durationTagText, { color: colors.primary }]}
								>
									{calculateDuration(shift.startTime, shift.endTime)}h
								</Text>
							</View>
						</View>
					</View>
				</View>

				{/* Section: Compensation */}
				<View surface="transparent" style={styles.sectionInner}>
					<View surface="transparent" style={styles.payHeaderRow}>
						<View surface="transparent" style={styles.sectionHeader}>
							<Banknote size={16} color={colors.success} />
							<Text style={[styles.sectionTitle, { color: colors.text }]}>
								{t("screens.shiftModal.paySectionTitle", {
									defaultValue: "Mức lương & Thu nhập",
								})}
							</Text>
						</View>
						<Text style={[styles.payValue, { color: colors.success }]}>
							{shift.paymentAmount ? (
								shift.maxPaymentAmount != null &&
								shift.maxPaymentAmount > shift.paymentAmount ? (
									`${NumberService.formatNumberToVND(shift.paymentAmount)} - ${NumberService.formatNumberToVND(shift.maxPaymentAmount)}`
								) : (
									NumberService.formatNumberToVND(shift.paymentAmount)
								)
							) : (
								<Text style={styles.payNegotiable}>
									{t("screens.jobDetail.payNegotiable", {
										defaultValue: "Liên hệ",
									})}
								</Text>
							)}
						</Text>
					</View>

					{(isApproved || isConfirmed) && workerRelation?.paymentStatus && (
						<View surface="transparent" style={styles.rowItem}>
							<Text variant="muted" style={styles.rowLabel}>
								{t("screens.shiftModal.paymentStatus", {
									defaultValue: "Trạng thái thanh toán",
								})}
							</Text>
							<View
								surface="transparent"
								style={[
									styles.statusBadge,
									{
										backgroundColor:
											workerRelation.paymentStatus === "paid"
												? colors.success + "16"
												: colors.warning + "16",
									},
								]}
							>
								<Text
									style={[
										styles.statusBadgeText,
										{
											color:
												workerRelation.paymentStatus === "paid"
													? colors.success
													: colors.warning,
										},
									]}
								>
									{workerRelation.paymentStatus === "paid"
										? t("screens.shiftModal.paid", {
												defaultValue: "Đã thanh toán",
											})
										: t("screens.shiftModal.unpaid", {
												defaultValue: "Chưa thanh toán",
											})}
								</Text>
							</View>
						</View>
					)}
				</View>

				{/* Section: Place / Location */}
				{hasMultiplePlaces && hasPlace && (
					<View surface="transparent" style={styles.sectionInner}>
						<View surface="transparent" style={styles.sectionHeader}>
							<MapPin size={16} color={colors.primary} />
							<Text style={[styles.sectionTitle, { color: colors.text }]}>
								{t("screens.shiftModal.locationSectionTitle", {
									defaultValue: "Địa điểm làm việc",
								})}
							</Text>
						</View>

						<TouchableOpacity
							activeOpacity={0.7}
							onPress={handleOpenMap}
							style={styles.placePressable}
							accessibilityRole="link"
							accessibilityLabel={t("screens.shiftModal.openMaps", {
								defaultValue: "Mở trên Google Maps",
							})}
						>
							<View surface="transparent" style={styles.placeInfo}>
								{isValidPlaceName(placeName) ? (
									<>
										<View surface="transparent" style={styles.placeNameRow}>
											<Text style={[styles.placeName, { color: colors.text }]}>
												{placeName}
											</Text>
											<ExternalLink size={14} color={colors.primary} />
										</View>
										{!!placeAddress && (
											<Text variant="muted" style={styles.placeAddress}>
												{placeAddress}
											</Text>
										)}
									</>
								) : (
									!!placeAddress && (
										<View surface="transparent" style={styles.placeNameRow}>
											<Text style={[styles.placeName, { color: colors.text }]}>
												{placeAddress}
											</Text>
											<ExternalLink size={14} color={colors.primary} />
										</View>
									)
								)}
							</View>
						</TouchableOpacity>
					</View>
				)}

				{/* Section: Recruitment Requirements */}
				<View surface="transparent" style={styles.sectionInner}>
					<View surface="transparent" style={styles.sectionHeader}>
						<Users size={16} color={colors.primary} />
						<Text style={[styles.sectionTitle, { color: colors.text }]}>
							{t("screens.shiftModal.recruitmentSectionTitle", {
								defaultValue: "Yêu cầu tuyển dụng",
							})}
						</Text>
					</View>

					<View surface="transparent" style={styles.rowItem}>
						<Text variant="muted" style={styles.rowLabel}>
							{t("screens.shiftModal.workerCount", {
								defaultValue: "Số lượng nhân sự",
							})}
						</Text>
						<View surface="transparent" style={styles.workerCountValue}>
							<Users size={13} color={colors.textMuted} />
							<Text style={[styles.rowValueBold, { color: colors.textMuted }]}>
								{shift.numberOfWorkers != null
									? `${shift.currentWorkerCount ?? 0}/${shift.numberOfWorkers}`
									: (shift.currentWorkerCount ?? 0)}
							</Text>
						</View>
					</View>

					{!isPending && !isApproved && !isConfirmed && (
						<View surface="transparent" style={styles.rowItem}>
							<Text variant="muted" style={styles.rowLabel}>
								{t("screens.shiftModal.approvalMethod", {
									defaultValue: "Phương thức duyệt",
								})}
							</Text>
							<View surface="transparent" style={styles.approvalRow}>
								{shift.approvalRequired ? (
									<>
										<ShieldAlert size={14} color={colors.warning} />
										<Text
											style={[styles.rowValueBold, { color: colors.warning }]}
										>
											{t("screens.shiftModal.approvalRequired", {
												defaultValue: "Cần xét duyệt hồ sơ",
											})}
										</Text>
									</>
								) : (
									<>
										<ShieldCheck size={14} color={colors.success} />
										<Text
											style={[styles.rowValueBold, { color: colors.success }]}
										>
											{t("screens.shiftModal.instantApproval", {
												defaultValue: "Nhận ngay lập tức",
											})}
										</Text>
									</>
								)}
							</View>
						</View>
					)}
				</View>

				{/* Section: Shift Notes */}
				{!!shift.notes && (
					<>
						<View surface="transparent" style={styles.sectionInner}>
							<View surface="transparent" style={styles.sectionHeader}>
								<FileText size={16} color={colors.primary} />
								<Text style={[styles.sectionTitle, { color: colors.text }]}>
									{t("screens.shiftModal.notesSectionTitle", {
										defaultValue: "Ghi chú ca làm việc",
									})}
								</Text>
							</View>
							<Text variant="muted" style={styles.notesText}>
								{shift.notes.trim()}
							</Text>
						</View>
					</>
				)}
			</View>
		</ScrollView>
	);

	const renderActionButtons = () => {
		const leaveButton = canLeave ? (
			<TouchableOpacity
				style={[styles.leaveActionBtn, { borderColor: colors.danger + "55" }]}
				onPress={() => setShowLeaveConfirm(true)}
				disabled={isLeaving || isProcessing}
				activeOpacity={0.7}
				accessibilityRole="button"
			>
				<LogOut size={15} color={colors.danger} />
				<Text style={[styles.closeBtnText, { color: colors.danger }]}>
					{isPending
						? t("components.shiftCard.withdrawApplication", {
								defaultValue: "Rút đơn ứng tuyển",
							})
						: t("components.shiftCard.leaveShift")}
				</Text>
			</TouchableOpacity>
		) : null;

		if (showLeaveConfirm && canLeave) {
			return (
				<View surface="transparent" style={styles.leaveConfirmWrap}>
					{notifiesEmployer && (
						<View surface="transparent" style={styles.leaveReasonField}>
							<Text style={[styles.leaveReasonLabel, { color: colors.text }]}>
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
					<View surface="transparent" style={styles.actionRow}>
						<TouchableOpacity
							style={[styles.closeBtnOutline, { borderColor: colors.border }]}
							onPress={() => setShowLeaveConfirm(false)}
							disabled={isLeaving}
							activeOpacity={0.7}
						>
							<Text style={[styles.closeBtnText, { color: colors.text }]}>
								{t("common.cancel", { defaultValue: "Hủy" })}
							</Text>
						</TouchableOpacity>
						<TouchableOpacity
							style={[
								styles.leaveConfirmBtn,
								{ backgroundColor: colors.danger },
							]}
							onPress={handleLeave}
							disabled={isLeaving}
							activeOpacity={0.8}
						>
							{isLeaving ? (
								<ActivityIndicator size="small" color="#fff" />
							) : (
								<Text style={[styles.primaryActionBtnText, { color: "#fff" }]}>
									{isPending
										? t("components.shiftCard.withdrawApplication", {
												defaultValue: "Rút đơn ứng tuyển",
											})
										: t("components.shiftCard.leaveShift")}
								</Text>
							)}
						</TouchableOpacity>
					</View>
				</View>
			);
		}

		if (isOwnJob) {
			return (
				<View surface="transparent" style={styles.actionRow}>
					<View surface="transparent" style={styles.ownJobNotice}>
						<Info size={14} color={colors.textMuted} />
						<Text variant="muted" style={styles.ownJobNoticeText}>
							{t("screens.shiftModal.ownJobNotice", {
								defaultValue: "Đây là ca làm việc do bạn đăng tuyển",
							})}
						</Text>
					</View>
				</View>
			);
		}

		if (isConfirmed) {
			return (
				<View surface="transparent" style={styles.actionRow}>
					{leaveButton}
					<TouchableOpacity
						style={[
							styles.primaryActionBtn,
							{ backgroundColor: colors.primary },
						]}
						onPress={handleActionPress}
						activeOpacity={0.8}
					>
						<CalendarCheck2 size={16} color="#fff" />
						<Text style={[styles.primaryActionBtnText, { color: "#fff" }]}>
							{t("screens.shiftModal.goToShiftDetail", {
								defaultValue: "Vào trang chi tiết ca làm",
							})}
						</Text>
						<ArrowRight size={15} color="#fff" />
					</TouchableOpacity>
				</View>
			);
		}

		if (isPending) {
			return (
				<View surface="transparent" style={styles.actionRow}>
					{leaveButton}
				</View>
			);
		}

		if (!job.allowApplication && !isApproved) {
			return (
				<View surface="transparent" style={styles.actionRow}>
					<View surface="transparent" style={styles.ownJobNotice}>
						<Info size={14} color={colors.textMuted} />
						<Text variant="muted" style={styles.ownJobNoticeText}>
							{t("screens.shiftModal.noApplicationNotice", {
								defaultValue: "Công việc hiện không nhận đơn ứng tuyển",
							})}
						</Text>
					</View>
				</View>
			);
		}

		// Application button state
		let buttonText = t("screens.jobDetail.applyForShift", {
			defaultValue: "Ứng tuyển ca này",
		});
		let buttonDisabled = false;
		let buttonVariant: "primary" | "secondary" | "outline" = "primary";

		if (shift.exit && shift.exit !== ShiftUserExitTypes.Denied) {
			buttonText = t("screens.jobDetail.applyAgain", {
				defaultValue: "Ứng tuyển lại",
			});
			buttonVariant = "outline";
		} else if (isPending) {
			buttonText = t("screens.jobDetail.applicationPending", {
				defaultValue: "Đang chờ xét duyệt",
			});
			buttonDisabled = true;
			buttonVariant = "secondary";
		} else if (isApproved) {
			buttonText = t("components.shiftCard.confirmShiftButton", {
				defaultValue: "Xác nhận tham gia",
			});
		}

		return (
			<View surface="transparent" style={styles.actionRow}>
				{isApproved && leaveButton}
				<TouchableOpacity
					style={[
						styles.primaryActionBtn,
						buttonVariant === "primary" && {
							backgroundColor: colors.primary,
						},
						buttonVariant === "outline" && {
							backgroundColor: "transparent",
							borderColor: colors.primary,
							borderWidth: 1.5,
						},
						buttonVariant === "secondary" && {
							backgroundColor: colors.surface,
							borderColor: colors.border,
							borderWidth: 1,
						},
						buttonDisabled && { opacity: 0.6 },
					]}
					disabled={buttonDisabled || isProcessing}
					onPress={handleActionPress}
					activeOpacity={0.8}
				>
					{isProcessing ? (
						<ActivityIndicator
							size="small"
							color={buttonVariant === "primary" ? "#fff" : colors.primary}
						/>
					) : (
						<Text
							style={[
								styles.primaryActionBtnText,
								buttonVariant === "primary" && { color: "#fff" },
								buttonVariant === "outline" && {
									color: colors.primary,
								},
								buttonVariant === "secondary" && {
									color: colors.textMuted,
								},
							]}
						>
							{buttonText}
						</Text>
					)}
				</TouchableOpacity>
			</View>
		);
	};

	if (isDesktop) {
		return (
			<Modal
				visible={visible}
				transparent
				animationType="fade"
				onRequestClose={onClose}
				statusBarTranslucent
			>
				<View surface="transparent" style={styles.desktopOverlay}>
					<Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
					<View
						surface="surface"
						style={[
							styles.desktopDialog,
							{
								backgroundColor: colors.surface,
								borderColor: colors.border,
							},
						]}
					>
						{renderContent()}
						<View
							surface="transparent"
							style={[styles.desktopFooter, { borderTopColor: colors.border }]}
						>
							{renderActionButtons()}
						</View>
					</View>
				</View>
			</Modal>
		);
	}

	return (
		<BottomSheet visible={visible} onDismiss={onClose}>
			<View surface="background" style={styles.mobileSheet}>
				<View
					surface="surface"
					style={[
						styles.mobileHeader,
						{
							borderBottomColor: colors.border,
							backgroundColor: colors.surface,
						},
					]}
				>
					<Text style={[styles.modalTitle, { color: colors.text }]}>
						{t("screens.shiftModal.title", {
							defaultValue: "Chi tiết ca làm việc",
						})}
					</Text>
					<TouchableOpacity
						style={[
							styles.iconCloseBtn,
							{ backgroundColor: colors.background },
						]}
						onPress={onClose}
						activeOpacity={0.7}
					>
						<X size={18} color={colors.text} />
					</TouchableOpacity>
				</View>

				{renderContent(true)}

				<View
					surface="surface"
					style={[
						styles.mobileFooter,
						{
							borderTopColor: colors.border,
							backgroundColor: colors.surface,
						},
					]}
				>
					{renderActionButtons()}
				</View>
			</View>
		</BottomSheet>
	);
}

const styles = StyleSheet.create({
	// Desktop Overlay & Dialog
	desktopOverlay: {
		...StyleSheet.absoluteFill,
		backgroundColor: "rgba(0, 0, 0, 0.5)",
		justifyContent: "center",
		alignItems: "center",
		padding: 24,
		zIndex: 9999,
	},
	desktopDialog: {
		width: "100%",
		maxWidth: 580,
		maxHeight: "90%",
		borderRadius: 20,
		borderWidth: 1,
		overflow: "hidden",
		display: "flex",
		flexDirection: "column",
		...shadow({
			color: "#000",
			offsetX: 0,
			offsetY: 8,
			opacity: 0.25,
			blur: 24,
			elevation: 16,
		}),
	},
	desktopFooter: {
		paddingHorizontal: 20,
		paddingVertical: 14,
		borderTopWidth: 1,
	},

	// Mobile Bottom Sheet
	mobileSheet: {
		maxHeight: "100%",
		display: "flex",
		flexDirection: "column",
	},
	mobileHeader: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		paddingHorizontal: 16,
		paddingVertical: 14,
		borderBottomWidth: 1,
	},
	mobileFooter: {
		paddingHorizontal: 16,
		paddingTop: 12,
		paddingBottom: 12,
		borderTopWidth: 1,
	},

	modalTitle: {
		fontSize: 17,
		fontWeight: "700",
	},
	iconCloseBtn: {
		width: 32,
		height: 32,
		borderRadius: 16,
		alignItems: "center",
		justifyContent: "center",
	},

	// Scrollable Content
	scrollArea: {
		flex: 1,
	},
	sheetScrollArea: {
		flexShrink: 1,
	},
	scrollContent: {
		padding: 16,
		gap: 14,
	},

	// Banner
	banner: {
		flexDirection: "row",
		alignItems: "flex-start",
		gap: 12,
		padding: 14,
		borderRadius: 12,
		borderWidth: 1,
	},
	bannerContent: {
		flex: 1,
		gap: 3,
	},
	exitBannerContent: {
		flex: 1,
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		gap: 12,
	},
	exitBannerTitle: {
		flex: 1,
	},
	bannerTitle: {
		fontSize: 14,
		fontWeight: "700",
	},
	bannerSubtitle: {
		fontSize: 12,
		lineHeight: 16,
	},
	bannerDate: {
		fontSize: 11,
		flexShrink: 0,
	},

	urgentBox: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		paddingHorizontal: 14,
		paddingVertical: 10,
		borderRadius: 10,
		borderWidth: 1,
	},
	urgentBoxText: {
		fontSize: 13,
		fontWeight: "700",
	},

	// Single block for shift details
	singleBlock: {
		borderRadius: 14,
		padding: 16,
		gap: 16,
	},
	sectionInner: {
		gap: 8,
	},
	payHeaderRow: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		gap: 10,
	},
	sectionHeader: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
	},
	sectionTitle: {
		fontSize: 14,
		fontWeight: "700",
	},

	rowItem: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		gap: 10,
		paddingVertical: 2,
	},
	rowLabel: {
		fontSize: 13,
	},
	rowValueBold: {
		fontSize: 13,
		fontWeight: "600",
	},
	rowValue: {
		fontSize: 13,
	},
	timeValRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
	},
	durationTag: {
		paddingHorizontal: 6,
		paddingVertical: 2,
		borderRadius: 6,
	},
	durationTagText: {
		fontSize: 11,
		fontWeight: "700",
	},

	payValue: {
		fontSize: 16,
		fontWeight: "600",
	},
	payNegotiable: {
		fontSize: 13,
		fontStyle: "italic",
	},

	statusBadge: {
		paddingHorizontal: 8,
		paddingVertical: 3,
		borderRadius: 6,
		flexDirection: "row",
		alignItems: "center",
		gap: 4,
	},
	statusBadgeText: {
		fontSize: 12,
		fontWeight: "600",
	},

	placeName: {
		fontSize: 14,
		fontWeight: "600",
	},
	placeAddress: {
		fontSize: 12,
		lineHeight: 16,
	},
	placePressable: {
		gap: 3,
	},
	placeInfo: {
		gap: 3,
	},
	placeNameRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
	},

	approvalRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
	},
	workerCountValue: {
		flexDirection: "row",
		alignItems: "center",
		gap: 4,
	},

	notesText: {
		fontSize: 13,
		lineHeight: 18,
	},

	// Action Bar & Buttons
	actionRow: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "flex-end",
		gap: 10,
	},
	ownJobNotice: {
		flex: 1,
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
	},
	ownJobNoticeText: {
		fontSize: 12,
	},
	closeBtnOutline: {
		paddingVertical: 11,
		paddingHorizontal: 18,
		borderRadius: 10,
		borderWidth: 1,
		alignItems: "center",
		justifyContent: "center",
	},
	closeBtnText: {
		fontSize: 14,
		fontWeight: "600",
	},
	leaveActionBtn: {
		flex: 1,
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 6,
		paddingVertical: 11,
		paddingHorizontal: 14,
		borderRadius: 10,
		borderWidth: 1,
	},
	leaveConfirmWrap: {
		gap: 10,
	},
	leaveReasonField: {
		gap: 6,
	},
	leaveReasonLabel: {
		fontSize: 13,
		fontWeight: "600",
	},
	leaveConfirmBtn: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		paddingVertical: 12,
		paddingHorizontal: 18,
		borderRadius: 10,
	},
	primaryActionBtn: {
		flex: 1,
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 8,
		paddingVertical: 12,
		paddingHorizontal: 20,
		borderRadius: 10,
	},
	primaryActionBtnText: {
		fontSize: 14,
		fontWeight: "700",
	},
});
