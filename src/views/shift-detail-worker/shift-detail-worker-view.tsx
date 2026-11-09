import { router } from "expo-router";
import {
	AlertCircle,
	Armchair,
	ArrowLeft,
	Ban,
	Briefcase,
	Building2,
	Calendar,
	CalendarCheck2,
	Camera,
	CheckCircle2,
	ChevronRight,
	Clock,
	CreditCard,
	ExternalLink,
	FileText,
	LogIn,
	LogOut,
	MapPin,
	MapPinOff,
	MessageCircle,
	Video,
	Zap } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
	ActivityIndicator,
	Linking, 
	RefreshControl,
	ScrollView,
	StyleSheet,
	TouchableOpacity,
	useWindowDimensions } from "react-native";
import useResponsive from "@/hooks/responsive.hook";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { isUsableCoordinate } from "@/common/constants/map";
import { formatCurrency } from "@/common/format/number.format";
import { shadow } from "@/common/styles/shadow";
import MascotLoading from "@/components/mascot/mascot-loading";
import { ConfirmModal } from "@/components/modals/Confirm";
import { CheckInOutModal } from "@/components/modals/check-in-out-modal";
import ReportLocationModal from "@/components/modals/report-location-modal";
import ReportThread from "@/components/report-thread";
import ShiftNotes from "@/components/shift-notes";
import ShiftReportButton from "@/components/shift-report-button";
import { Button } from "@/components/ui/button";
import Image from "@/components/ui/image";
import { Input } from "@/components/ui/input";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import VideoPreviewModal from "@/components/video-preview-modal";
import { formatVnd } from "@/features/shift-payment/vietqr";
import { useTheme } from "@/hooks/contexts/theme.context";
import usePlatform from "@/hooks/platform.hook";
import { formatDate } from "@/services/date.service";
import { ShiftDetailWorkerReport } from "./shift-detail-worker.type";
import useShiftDetailWorkerView from "./shift-detail-worker-view.hook";

interface ShiftDetailWorkerViewProps {
	shiftId: string;
}

export default function ShiftDetailWorkerView({
	shiftId }: ShiftDetailWorkerViewProps) {
	const { t } = useTranslation();
	const { colors } = useTheme();
	const insets = useSafeAreaInsets();
	const { isIOS } = usePlatform();
	const { isDesktop } = useResponsive();

	const {
		auth,
		query,
		shift,
		job,
		worker,
		reports,
		bankAccount,
		isRefreshing,
		handleRefresh,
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
		canCheckIn,
		hasCheckedIn,
		hasCheckedOut,
		isEnded,
		checkInOpensAt } = useShiftDetailWorkerView(shiftId);

	/** The report video playing in the app, if any. */
	const [videoUri, setVideoUri] = useState<string | null>(null);
	const [mapModalData, setMapModalData] = useState<{
		location: { latitude: number; longitude: number };
		title: string;
		timestamp?: string;
		address?: string;
	} | null>(null);

	if (query.isLoading && !shift) {
		return (
			<View
				surface="background"
				style={[styles.center, { paddingTop: insets.top }]}
			>
				<MascotLoading
					title={t("common.loading", { defaultValue: "Đang tải dữ liệu…" })}
				/>
			</View>
		);
	}

	if (query.isError || !shift) {
		return (
			<View
				surface="background"
				style={[styles.center, { paddingTop: insets.top }]}
			>
				<AlertCircle size={40} color={colors.danger} />
				<Text style={[styles.errorTitle, { color: colors.text }]}>
					{t("screens.shiftDetails.loadError", {
						defaultValue: "Không thể tải thông tin ca làm" })}
				</Text>
				<Button
					label={t("common.retry", { defaultValue: "Thử lại" })}
					onPress={() => query.refetch()}
					style={styles.retryBtn}
				/>
				<Button
					variant="outline"
					label={t("common.back", { defaultValue: "Quay lại" })}
					onPress={() =>
						router.canGoBack() ? router.back() : router.replace("/")
					}
					style={styles.backBtn}
				/>
			</View>
		);
	}

	const isApproved = worker?.status === "approved";
	const isConfirmed = worker?.status === "confirmed";
	const isPending = worker?.status === "pending";
	const isCancelled = shift.status === "cancelled";
	const isFinished = shift.status === "finished";
	const isPaid = worker?.paymentStatus === "paid";
	const awaitsAutoApplyAccept = worker?.autoApplyStatus === "pending";

	const statusBadge = isCancelled
		? {
				label: t("status.cancelled", { defaultValue: "Đã huỷ" }),
				color: colors.danger,
				bg: colors.danger + "18",
				border: colors.danger + "35",
				Icon: Ban }
		: isConfirmed
			? {
					label: t("components.shiftCard.statusConfirmed", {
						defaultValue: "Đã xác nhận" }),
					color: colors.primary,
					bg: colors.primary + "18",
					border: colors.primary + "35",
					Icon: CheckCircle2 }
			: isApproved
				? {
						label: t("components.shiftCard.statusApproved", {
							defaultValue: "Đã duyệt" }),
						color: colors.success,
						bg: colors.success + "18",
						border: colors.success + "35",
						Icon: CheckCircle2 }
				: {
						label: t("components.shiftCard.statusPending", {
							defaultValue: "Chờ duyệt" }),
						color: colors.warning,
						bg: colors.warning + "18",
						border: colors.warning + "35",
						Icon: Clock };

	const StatusIcon = statusBadge.Icon;

	// Sorted reports: check_in (1) -> check_out (2) -> report (3), then by createdAt asc
	const sortedReports = [...reports].sort((a, b) => {
		const orderA = a.type === "check_in" ? 1 : a.type === "check_out" ? 2 : 3;
		const orderB = b.type === "check_in" ? 1 : b.type === "check_out" ? 2 : 3;
		if (orderA !== orderB) return orderA - orderB;
		return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
	});

	const openMap = (
		loc?: { latitude: number; longitude: number } | null,
		address?: string,
		title?: string,
	) => {
		if (loc && isUsableCoordinate(loc)) {
			setMapModalData({
				location: loc,
				title:
					title ||
					t("screens.shiftDetails.verifiedLocation", {
						defaultValue: "Vị trí đã ghi nhận" }),
				address });
		} else if (address) {
			const url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
			Linking.openURL(url);
		}
	};

	return (
		<View surface="background" style={styles.container}>
			{/* Top Header */}
			<View
				surface="background"
				style={[
					styles.headerBar,
					{
						paddingTop: insets.top + (isDesktop ? 12 : isIOS ? 4 : 10),
						borderBottomColor: colors.border },
				]}
			>
				<View surface="transparent" style={styles.headerInner}>
					<TouchableOpacity
						onPress={() =>
							router.canGoBack() ? router.back() : router.replace("/")
						}
						style={styles.iconBtn}
						accessibilityRole="button"
						accessibilityLabel={t("common.back", { defaultValue: "Quay lại" })}
					>
						<ArrowLeft size={22} color={colors.text} />
					</TouchableOpacity>
					<Text
						style={[styles.headerTitle, { color: colors.text }]}
						numberOfLines={1}
					>
						{t("screens.shiftDetails.title", { defaultValue: "Chi tiết ca làm" })}
					</Text>
					<View surface="transparent" style={styles.headerRightActions}>
						{!!job?.id && (
							<TouchableOpacity
								onPress={() => router.push(`/job/${job.id}`)}
								style={styles.iconBtn}
								accessibilityRole="button"
								accessibilityLabel={t("components.shiftCard.viewJobShort", {
									defaultValue: "Xem công việc" })}
							>
								<Briefcase size={19} color={colors.primary} />
							</TouchableOpacity>
						)}
					</View>
				</View>
			</View>

			<ScrollView
				contentContainerStyle={[
					styles.content,
					isDesktop && styles.desktopContent,
					{ paddingBottom: insets.bottom + 32 },
				]}
				refreshControl={
					<RefreshControl
						refreshing={isRefreshing}
						onRefresh={handleRefresh}
						tintColor={colors.primary}
					/>
				}
			>
				{/* Main Shift Summary Card */}
				<View surface="transparent" style={styles.flatSection}>
					<View surface="transparent" style={styles.cardHeaderRow}>
						<View surface="transparent" style={styles.cardBadgeRow}>
							<View
								surface="transparent"
								style={[
									styles.statusBadge,
									{
										backgroundColor: statusBadge.bg,
										borderColor: statusBadge.border },
								]}
							>
								<StatusIcon size={12} color={statusBadge.color} />
								<Text
									style={[styles.statusBadgeText, { color: statusBadge.color }]}
								>
									{statusBadge.label}
								</Text>
							</View>

							{awaitsAutoApplyAccept && (
								<View
									surface="transparent"
									style={[
										styles.statusBadge,
										{
											backgroundColor: colors.primary + "18",
											borderColor: colors.primary + "35" },
									]}
								>
									<Zap size={12} color={colors.primary} />
									<Text
										style={[styles.statusBadgeText, { color: colors.primary }]}
									>
										{t("components.shiftCard.autoAppliedBadge", {
											defaultValue: "Auto-apply" })}
									</Text>
								</View>
							)}
						</View>

						{/* Payment badge */}
						<View
							surface="transparent"
							style={[
								styles.statusBadge,
								{
									backgroundColor: isPaid
										? colors.success + "18"
										: colors.warning + "18",
									borderColor: isPaid
										? colors.success + "35"
										: colors.warning + "35" },
							]}
						>
							{isPaid ? (
								<CheckCircle2 size={12} color={colors.success} />
							) : (
								<Clock size={12} color={colors.warning} />
							)}
							<Text
								style={[
									styles.statusBadgeText,
									{ color: isPaid ? colors.success : colors.warning },
								]}
							>
								{isPaid
									? t("view:shiftHistory.status.paid", {
											defaultValue: "Đã thanh toán" })
									: t("view:shiftHistory.status.unpaid", {
											defaultValue: "Chưa thanh toán" })}
							</Text>
						</View>
					</View>

					{/* Job & Shift Titles */}
					<Text style={[styles.shiftMainTitle, { color: colors.text }]}>
						{job?.title ||
							t("screens.shiftDetails.untitled", {
								defaultValue: "Ca làm việc" })}
					</Text>

					<ShiftNotes
						label={t("screens.shiftDetails.notes")}
						notes={shift.notes}
						style={styles.shiftNotes}
					/>

					{!!job?.id && (
						<TouchableOpacity
							onPress={() => router.push(`/job/${job.id}`)}
							activeOpacity={0.7}
							style={[
								styles.jobCardBtn,
								{
									backgroundColor: colors.primary + "10",
									borderColor: colors.primary + "30" },
							]}
							accessibilityRole="button"
						>
							<View surface="transparent" style={styles.jobCardBtnIconWrap}>
								<Briefcase size={16} color={colors.primary} />
							</View>
							<View surface="transparent" style={styles.jobCardBtnContent}>
								<Text
									style={[styles.jobCardBtnTitle, { color: colors.primary }]}
									numberOfLines={1}
								>
									{job.title ||
										t("components.shiftCard.viewJobShort", {
											defaultValue: "Xem công việc" })}
								</Text>
								<Text variant="muted" style={styles.jobCardBtnSub}>
									{t("screens.shiftDetails.viewJobPrompt", {
										defaultValue: "Xem chi tiết công việc" })}
								</Text>
							</View>
							<ChevronRight size={16} color={colors.primary} />
						</TouchableOpacity>
					)}

					{/* Time & Date */}
					<View surface="transparent" style={styles.timeBlock}>
						<View surface="transparent" style={styles.infoRow}>
							<Calendar size={15} color={colors.textMuted} />
							<Text style={[styles.infoRowText, { color: colors.text }]}>
								{formatDate({
									date: new Date(shift.startTime),
									template: "date" })}
							</Text>
						</View>
						<View surface="transparent" style={styles.infoRow}>
							<Clock size={15} color={colors.textMuted} />
							<Text style={[styles.infoRowText, { color: colors.text }]}>
								{formatDate({
									date: new Date(shift.startTime),
									template: "time" })}
								{" – "}
								{formatDate({
									date: new Date(shift.endTime),
									template: "time" })}
							</Text>
						</View>
					</View>

					{/* Pay Amount */}
					<View
						surface="transparent"
						style={[styles.payRow, { borderTopColor: colors.border }]}
					>
						<Text variant="muted" style={styles.payLabel}>
							{t("screens.shiftDetails.pay", { defaultValue: "Tiền công" })}
						</Text>
						<Text style={[styles.payValue, { color: colors.success }]}>
							{worker?.paymentAmount != null
								? formatVnd(worker.paymentAmount)
								: shift.maxPaymentAmount != null && shift.paymentAmount != null && shift.maxPaymentAmount > shift.paymentAmount
									? `${formatVnd(shift.paymentAmount)} - ${formatVnd(shift.maxPaymentAmount)}`
									: formatVnd(shift.paymentAmount ?? 0)}
						</Text>
					</View>
				</View>

				{/* Action Callout Banners */}
				{/* Approved by employer -> Confirm button */}
				{isApproved && (
					<View
						surface="transparent"
						style={[
							styles.actionBanner,
							{
								backgroundColor: colors.success + "14",
								borderColor: colors.success + "40" },
						]}
					>
						<View surface="transparent" style={styles.actionBannerHead}>
							<CalendarCheck2 size={20} color={colors.success} />
							<View surface="transparent" style={styles.actionBannerText}>
								<Text
									style={[styles.actionBannerTitle, { color: colors.text }]}
								>
									{t("components.shiftCard.confirmShiftTitle", {
										defaultValue: "Nhà tuyển dụng đã duyệt bạn!" })}
								</Text>
								<Text variant="muted" style={styles.actionBannerSub}>
									{t("components.shiftCard.confirmShiftDescription", {
										defaultValue:
											"Xác nhận để giữ chỗ và cam kết đi làm đúng giờ." })}
								</Text>
							</View>
						</View>
						<Button
							onPress={() => setShowConfirmModal(true)}
							disabled={isConfirming}
							icon={<CheckCircle2 size={16} color="#fff" />}
							label={
								isConfirming
									? t("common.confirming", { defaultValue: "Đang xác nhận…" })
									: t("components.shiftCard.confirmShiftButton", {
											defaultValue: "Xác nhận ca làm" })
							}
							style={{ backgroundColor: colors.success }}
						/>
					</View>
				)}

				{/* Auto-applied waiting for acceptance */}
				{!isApproved && awaitsAutoApplyAccept && (
					<View
						surface="transparent"
						style={[
							styles.actionBanner,
							{
								backgroundColor: colors.primary + "14",
								borderColor: colors.primary + "40" },
						]}
					>
						<View surface="transparent" style={styles.actionBannerHead}>
							<Zap size={20} color={colors.primary} />
							<View surface="transparent" style={styles.actionBannerText}>
								<Text
									style={[styles.actionBannerTitle, { color: colors.text }]}
								>
									{t("components.shiftCard.acceptAutoApplyButton", {
										defaultValue: "Đã tự động đăng ký ca này" })}
								</Text>
								<Text variant="muted" style={styles.actionBannerSub}>
									{isPending
										? t(
												"components.shiftCard.autoAppliedWaitingEmployerDescription",
												{
													defaultValue: "Đang chờ nhà tuyển dụng duyệt hồ sơ." },
											)
										: t(
												"components.shiftCard.autoAppliedConfirmedDescription",
												{
													defaultValue:
														"Nhấn đồng ý để xác nhận bạn sẵn sàng làm ca này." },
											)}
								</Text>
							</View>
						</View>
						<Button
							onPress={handleAcceptAutoApply}
							disabled={isConfirming}
							label={t("components.shiftCard.acceptAutoApplyButton", {
								defaultValue: "Đồng ý ca làm" })}
						/>
					</View>
				)}

				{/* Confirmed shift: Check-in / Check-out actions */}
				{isConfirmed && (
					<View surface="transparent" style={styles.attendanceSection}>
						<Text style={[styles.sectionTitle, { color: colors.text }]}>
							{t("screens.shiftDetails.attendance", {
								defaultValue: "Chấm công ca làm" })}
						</Text>

						{/* State 1: Not checked in yet, but check-in is open */}
						{!hasCheckedIn && canCheckIn && (
							<View surface="transparent" style={styles.attendancePrompt}>
								<Text variant="muted" style={styles.attendanceHint}>
									{t("components.shiftCard.checkInDescription", {
										defaultValue:
											"Chụp ảnh hoặc quay video tại nơi làm để check-in." })}
								</Text>
								<Button
									onPress={() => setShowCheckInModal(true)}
									disabled={isCheckingIn}
									icon={<Camera size={16} color="#fff" />}
									label={
										isCheckingIn
											? t("common.checkingIn", {
													defaultValue: "Đang check-in…" })
											: t("components.shiftCard.checkInButton", {
													defaultValue: "Check-in ngay" })
									}
									style={{ backgroundColor: colors.primary }}
								/>
							</View>
						)}

						{/* State 2: Not checked in yet and check-in is not open yet */}
						{!hasCheckedIn && !canCheckIn && !isEnded && (
							<View
								surface="transparent"
								style={[
									styles.noticeBox,
									{
										backgroundColor: colors.primary + "10",
										borderColor: colors.primary + "25" },
								]}
							>
								<Clock size={16} color={colors.primary} />
								<Text style={[styles.noticeBoxText, { color: colors.primary }]}>
									{t("components.shiftCard.checkInOpensAt", {
										time: checkInOpensAt
											? formatDate({ date: checkInOpensAt, template: "time" })
											: "--:--",
										defaultValue: `Cổng check-in sẽ mở lúc ${
											checkInOpensAt
												? formatDate({ date: checkInOpensAt, template: "time" })
												: ""
										}` })}
								</Text>
							</View>
						)}

						{/* State 3: Already checked in, awaiting check-out */}
						{hasCheckedIn && !hasCheckedOut && !isEnded && (
							<View surface="transparent" style={styles.checkedInRow}>
								<View
									surface="transparent"
									style={[
										styles.noticeBox,
										{
											backgroundColor: colors.success + "12",
											borderColor: colors.success + "30" },
									]}
								>
									<CheckCircle2 size={16} color={colors.success} />
									<Text
										style={[styles.noticeBoxText, { color: colors.success }]}
									>
										{t("components.shiftCard.checkedInStatusHint", {
											time: worker?.checkedInAt
												? formatDate({
														date: new Date(worker.checkedInAt),
														template: "time" })
												: "",
											defaultValue: `Đã check-in lúc ${
												worker?.checkedInAt
													? formatDate({
															date: new Date(worker.checkedInAt),
															template: "time" })
													: ""
											}` })}
									</Text>
								</View>

								<View surface="transparent" style={styles.actionBtnRow}>
									<Button
										variant="outline"
										onPress={() => setShowCheckOutModal(true)}
										disabled={isCheckingOut}
										icon={<LogOut size={15} color={colors.primary} />}
										label={
											isCheckingOut
												? t("common.checkingOut", {
														defaultValue: "Đang check-out…" })
												: t("components.shiftCard.checkOutButton", {
														defaultValue: "Check-out" })
										}
										style={styles.flexBtn}
									/>
									<ShiftReportButton shiftId={shift.id} />
								</View>
							</View>
						)}

						{/* State 4: Already checked out */}
						{hasCheckedOut && (
							<View
								surface="transparent"
								style={[
									styles.noticeBox,
									{
										backgroundColor: colors.border + "50",
										borderColor: colors.border },
								]}
							>
								<CheckCircle2 size={16} color={colors.textMuted} />
								<Text
									style={[styles.noticeBoxText, { color: colors.textMuted }]}
								>
									{t("components.shiftCard.checkedOutBadge", {
										time: worker?.checkedOutAt
											? formatDate({
													date: new Date(worker.checkedOutAt),
													template: "time" })
											: "",
										defaultValue: `Đã check-out lúc ${
											worker?.checkedOutAt
												? formatDate({
														date: new Date(worker.checkedOutAt),
														template: "time" })
												: ""
										}` })}
								</Text>
							</View>
						)}
					</View>
				)}

				{/* Payout Bank Account Card / Reminder */}
				{isConfirmed &&
					(!bankAccount?.hasDefaultAccount ? (
						<View
							surface="surface"
							style={[
								styles.card,
								{
									borderColor: colors.warning + "55",
									backgroundColor: colors.warning + "0D" },
							]}
						>
							<View surface="transparent" style={styles.cardHeaderRow}>
								<View surface="transparent" style={styles.titleIconRow}>
									<CreditCard size={18} color={colors.warning} />
									<Text style={[styles.sectionTitle, { color: colors.text }]}>
										{t("screens.shiftDetails.payoutAccountReminderTitle", {
											defaultValue: "Tài khoản nhận tiền công" })}
									</Text>
								</View>
								<View
									surface="transparent"
									style={[
										styles.statusBadge,
										{
											backgroundColor: colors.warning + "20",
											borderColor: colors.warning + "40" },
									]}
								>
									<AlertCircle size={12} color={colors.warning} />
									<Text
										style={[styles.statusBadgeText, { color: colors.warning }]}
									>
										{t("screens.shiftDetails.payoutAccountMissingBadge", {
											defaultValue: "Chưa thiết lập" })}
									</Text>
								</View>
							</View>

							<Text variant="muted" style={styles.bankReminderDescription}>
								{t("screens.shiftDetails.payoutAccountReminderBody", {
									defaultValue:
										"Bạn chưa có tài khoản ngân hàng mặc định. Vui lòng thêm hoặc cài đặt tài khoản để nhà tuyển dụng có thể chuyển khoản tiền công sau khi ca làm kết thúc." })}
							</Text>

							<TouchableOpacity
								onPress={() =>
									router.push(
										!bankAccount?.hasAccount
											? "/bank-accounts/new"
											: "/bank-accounts",
									)
								}
								activeOpacity={0.7}
								style={[
									styles.bankActionBtn,
									{ backgroundColor: colors.warning },
								]}
								accessibilityRole="button"
							>
								<CreditCard size={15} color="#fff" />
								<Text style={styles.bankActionBtnText}>
									{!bankAccount?.hasAccount
										? t("screens.shiftDetails.addBankAccountBtn", {
												defaultValue: "Thêm tài khoản ngân hàng" })
										: t("screens.shiftDetails.setDefaultBankAccountBtn", {
												defaultValue: "Chọn tài khoản mặc định" })}
								</Text>
								<ChevronRight size={15} color="#fff" />
							</TouchableOpacity>
						</View>
					) : bankAccount?.defaultAccount ? (
						<View surface="transparent" style={styles.flatSection}>
							<View surface="transparent" style={styles.cardHeaderRow}>
								<View surface="transparent" style={styles.titleIconRow}>
									<CreditCard size={18} color={colors.primary} />
									<Text style={[styles.sectionTitle, { color: colors.text }]}>
										{t("screens.shiftDetails.payoutAccountTitle", {
											defaultValue: "Tài khoản nhận tiền công" })}
									</Text>
								</View>
								<TouchableOpacity
									onPress={() => router.push("/bank-accounts")}
									activeOpacity={0.7}
									style={styles.mapBtn}
									accessibilityRole="button"
								>
									<Text style={[styles.mapBtnText, { color: colors.primary }]}>
										{t("common.edit", { defaultValue: "Thay đổi" })}
									</Text>
									<ChevronRight size={12} color={colors.primary} />
								</TouchableOpacity>
							</View>

							<View surface="transparent" style={styles.bankInfoRow}>
								{bankAccount.defaultAccount.logo ? (
									<Image
										source={bankAccount.defaultAccount.logo}
										style={styles.bankLogo}
										contentFit="contain"
									/>
								) : (
									<View
										surface="transparent"
										style={[
											styles.bankLogoPlaceholder,
											{ backgroundColor: colors.primary + "15" },
										]}
									>
										<CreditCard size={18} color={colors.primary} />
									</View>
								)}
								<View surface="transparent" style={styles.bankInfoContent}>
									<Text
										style={[styles.bankName, { color: colors.text }]}
										numberOfLines={1}
									>
										{bankAccount.defaultAccount.shortName ||
											bankAccount.defaultAccount.name}
									</Text>
									<Text variant="muted" style={styles.bankNumber}>
										{bankAccount.defaultAccount.number}
									</Text>
								</View>
							</View>
						</View>
					) : null)}

				{/* Workplace Location Card */}
				{(() => {
					const workplace = (shift as any)?.place;
					if (!workplace) {
						return (
							<View surface="transparent" style={styles.flatSection}>
								<View surface="transparent" style={styles.cardHeaderRow}>
									<View surface="transparent" style={styles.titleIconRow}>
										<MapPinOff size={18} color={colors.warning} />
										<Text style={[styles.sectionTitle, { color: colors.text }]}>
											{t("screens.shiftDetails.workplace", {
												defaultValue: "Địa điểm làm việc" })}
										</Text>
									</View>
								</View>
								<Text style={[styles.placeName, { color: colors.warning }]}>
									{t("view:jobShiftListEmployer.unassignedPlace", {
										defaultValue: "Chưa gắn địa điểm" })}
								</Text>
							</View>
						);
					}
					return (
						<View surface="transparent" style={styles.flatSection}>
							<View surface="transparent" style={styles.cardHeaderRow}>
								<View surface="transparent" style={styles.titleIconRow}>
									<MapPin size={18} color={colors.primary} />
									<Text style={[styles.sectionTitle, { color: colors.text }]}>
										{t("screens.shiftDetails.workplace", {
											defaultValue: "Địa điểm làm việc" })}
									</Text>
								</View>
								<TouchableOpacity
									onPress={() =>
										openMap(
											workplace.location,
											workplace.address,
											workplace.name,
										)
									}
									activeOpacity={0.7}
									style={styles.mapBtn}
								>
									<Text style={[styles.mapBtnText, { color: colors.primary }]}>
										{t("viewMap", { defaultValue: "Bản đồ" })}
									</Text>
									<ExternalLink size={12} color={colors.primary} />
								</TouchableOpacity>
							</View>

							<Text style={[styles.placeName, { color: colors.text }]}>
								{workplace.name}
							</Text>
							<Text variant="muted" style={styles.placeAddress}>
								{workplace.address}
							</Text>
						</View>
					);
				})()}

				{/* Employer Card */}
				{!!job?.employer && (
					<View surface="transparent" style={styles.flatSection}>
						<View surface="transparent" style={styles.cardHeaderRow}>
							<View surface="transparent" style={styles.titleIconRow}>
								<Building2 size={18} color={colors.primary} />
								<Text style={[styles.sectionTitle, { color: colors.text }]}>
									{t("screens.shiftDetails.employer", {
										defaultValue: "Nhà tuyển dụng" })}
								</Text>
							</View>
							<TouchableOpacity
								onPress={() => router.push(`/job/${job.id}`)}
								activeOpacity={0.7}
								style={styles.mapBtn}
							>
								<Text style={[styles.mapBtnText, { color: colors.primary }]}>
									{t("components.shiftCard.viewJobShort", {
										defaultValue: "Xem tin" })}
								</Text>
								<ExternalLink size={12} color={colors.primary} />
							</TouchableOpacity>
						</View>

						<TouchableOpacity
							activeOpacity={0.7}
							onPress={() => router.push(`/employers/${job.employer.id}`)}
							style={styles.employerRow}
						>
							<Image
								source={job.employer.image}
								style={styles.employerAvatar}
								contentFit="cover"
							/>
							<View surface="transparent" style={styles.employerInfo}>
								<Text style={[styles.employerName, { color: colors.text }]}>
									{job.employer.name}
								</Text>
								{!!job.employer.organizationName && (
									<Text variant="muted" style={styles.orgName}>
										{job.employer.organizationName}
									</Text>
								)}
								{!!job.employer.username && (
									<Text variant="muted" style={styles.orgName}>
										@{job.employer.username}
									</Text>
								)}
							</View>
						</TouchableOpacity>

						<Button
							variant="outline"
							onPress={() => router.push(`/chat/join/${job.employer.id}`)}
							icon={<MessageCircle size={16} color={colors.primary} />}
							label={t("screens.shiftDetails.chatEmployer", {
								defaultValue: "Nhắn tin với nhà tuyển dụng" })}
						/>
					</View>
				)}

				{/* Worker Shift Relation & Role Details */}
				<View surface="transparent" style={styles.flatSection}>
					<Text style={[styles.sectionTitle, { color: colors.text }]}>
						{t("screens.shiftDetails.details", {
							defaultValue: "Thông tin vị trí & ca làm" })}
					</Text>

					<View surface="transparent" style={styles.detailGrid}>
						{!!worker?.slot?.title && (
							<View surface="transparent" style={styles.detailItem}>
								<Text variant="muted" style={styles.detailLabel}>
									{t("screens.shiftDetails.slot", {
										defaultValue: "Vị trí được phân" })}
								</Text>
								<View surface="transparent" style={styles.detailValueRow}>
									<Armchair size={14} color={colors.primary} />
									<Text style={[styles.detailValue, { color: colors.text }]}>
										{worker.slot.title}
									</Text>
								</View>
							</View>
						)}

						<View surface="transparent" style={styles.detailItem}>
							<Text variant="muted" style={styles.detailLabel}>
								{t("screens.shiftDetails.capacity", {
									defaultValue: "Số lượng người" })}
							</Text>
							<Text style={[styles.detailValue, { color: colors.text }]}>
								{shift.numberOfWorkers
									? `${shift.numberOfWorkers} ${t("common.workerUnit", { defaultValue: "người" })}`
									: t("common.unlimited", { defaultValue: "Không giới hạn" })}
							</Text>
						</View>

						<View surface="transparent" style={styles.detailItem}>
							<Text variant="muted" style={styles.detailLabel}>
								{t("screens.shiftDetails.checkInRequired", {
									defaultValue: "Yêu cầu check-in" })}
							</Text>
							<Text style={[styles.detailValue, { color: colors.text }]}>
								{shift.requiresCheckIn
									? t("common.yes", { defaultValue: "Có yêu cầu" })
									: t("common.no", { defaultValue: "Không" })}
							</Text>
						</View>

						{!!shift.lockTime && (
							<View surface="transparent" style={styles.detailItem}>
								<Text variant="muted" style={styles.detailLabel}>
									{t("screens.shiftDetails.lockTime", {
										defaultValue: "Hạn chốt ca" })}
								</Text>
								<Text style={[styles.detailValue, { color: colors.text }]}>
									{formatDate({
										date: new Date(shift.lockTime),
										template: "datetime" })}
								</Text>
							</View>
						)}
					</View>

					{/* Leave Shift Button: only if shift not yet started and not checked in */}
					{worker?.status && !hasCheckedIn && !isEnded && (
						<View
							surface="transparent"
							style={[styles.leaveRow, { borderTopColor: colors.border }]}
						>
							<Button
								variant="outline"
								size="sm"
								onPress={() => setShowLeaveModal(true)}
								disabled={isLeaving}
								icon={<LogOut size={14} color={colors.danger} />}
								label={t("components.shiftCard.leaveShift", {
									defaultValue: "Rời ca làm" })}
								textStyle={{ color: colors.danger }}
								style={[styles.leaveBtn, { borderColor: colors.danger + "50" }]}
							/>
						</View>
					)}
				</View>

				{/* Reports & Check-in / Check-out Timeline */}
				<View surface="transparent" style={styles.flatSection}>
					<View surface="transparent" style={styles.cardHeaderRow}>
						<View surface="transparent" style={styles.titleIconRow}>
							<FileText size={18} color={colors.primary} />
							<Text style={[styles.sectionTitle, { color: colors.text }]}>
								{t("screens.shiftDetails.reportsTitle", {
									defaultValue: "Báo cáo & Chấm công" })}
							</Text>
							<View
								surface="transparent"
								style={[
									styles.countBadge,
									{ backgroundColor: colors.primary + "18" },
								]}
							>
								<Text
									style={[styles.countBadgeText, { color: colors.primary }]}
								>
									{sortedReports.length}
								</Text>
							</View>
						</View>

						{/* The same actions as the attendance card, at hand beside the log
                they add to: check in when it opens, then check out or report. */}
						{isConfirmed && (
							<View surface="transparent" style={styles.reportActions}>
								{!hasCheckedIn && canCheckIn && (
									<TouchableOpacity
										style={styles.reportAction}
										onPress={() => setShowCheckInModal(true)}
										disabled={isCheckingIn}
										activeOpacity={0.7}
										accessibilityRole="button"
									>
										<LogIn size={15} color={colors.primary} />
										<Text
											style={[
												styles.reportActionText,
												{ color: colors.primary },
											]}
										>
											{isCheckingIn
												? t("common.checkingIn", {
														defaultValue: "Đang check-in…" })
												: t("reportTypes.check_in", {
														defaultValue: "Check-in" })}
										</Text>
									</TouchableOpacity>
								)}
								{hasCheckedIn && !hasCheckedOut && !isEnded && (
									<TouchableOpacity
										style={styles.reportAction}
										onPress={() => setShowCheckOutModal(true)}
										disabled={isCheckingOut}
										activeOpacity={0.7}
										accessibilityRole="button"
									>
										<LogOut size={15} color={colors.primary} />
										<Text
											style={[
												styles.reportActionText,
												{ color: colors.primary },
											]}
										>
											{isCheckingOut
												? t("common.checkingOut", {
														defaultValue: "Đang check-out…" })
												: t("reportTypes.check_out", {
														defaultValue: "Check-out" })}
										</Text>
									</TouchableOpacity>
								)}
								{hasCheckedIn && !isEnded && (
									<ShiftReportButton shiftId={shift.id} />
								)}
							</View>
						)}
					</View>

					{sortedReports.length === 0 ? (
						<View surface="transparent" style={styles.emptyReportsBox}>
							<Text variant="muted" style={styles.emptyReportsText}>
								{t("screens.shiftDetails.noReportsYet", {
									defaultValue:
										"Chưa có lượt check-in, check-out hoặc báo cáo nào." })}
							</Text>
						</View>
					) : (
						<View surface="transparent" style={styles.reportList}>
							{sortedReports.map((report, idx) => {
								const isCheckIn = report.type === "check_in";
								const isCheckOut = report.type === "check_out";
								const typeColor = isCheckIn
									? colors.success
									: isCheckOut
										? colors.primary
										: colors.warning;
								const TypeIcon = isCheckIn
									? LogIn
									: isCheckOut
										? LogOut
										: FileText;
								const typeLabel = isCheckIn
									? t("reportTypes.check_in", { defaultValue: "Check-in" })
									: isCheckOut
										? t("reportTypes.check_out", { defaultValue: "Check-out" })
										: t("reportTypes.report", { defaultValue: "Báo cáo ca" });

								const formattedTime = formatDate({
									date: new Date(report.createdAt),
									template: "datetime" });
								const hasValidLoc = isUsableCoordinate(report.location);

								return (
									<View
										key={report.id || idx}
										surface="transparent"
										style={[
											styles.reportItem,
											idx === sortedReports.length - 1 && {
												borderBottomWidth: 0 },
											{ borderBottomColor: colors.border },
										]}
									>
										<View surface="transparent" style={styles.reportItemHead}>
											<View surface="transparent" style={styles.reportBadgeRow}>
												<TypeIcon size={14} color={typeColor} />
												<View
													surface="transparent"
													style={[
														styles.reportTypeBadge,
														{
															backgroundColor: typeColor + "18",
															borderColor: typeColor + "35" },
													]}
												>
													<Text
														style={[
															styles.reportTypeBadgeText,
															{ color: typeColor },
														]}
													>
														{typeLabel}
													</Text>
												</View>
											</View>
											<Text
												variant="caption"
												style={{ color: colors.textMuted }}
											>
												{formattedTime}
											</Text>
										</View>

										{/* Message / Note */}
										{!!report.message && (
											<Text
												style={[styles.reportMessage, { color: colors.text }]}
											>
												{report.message}
											</Text>
										)}

										{/* Photo Media Preview */}
										{!!report.mediaUrl && report.mediaType === "photo" && (
											<Image
												source={report.mediaUrl}
												style={styles.reportMediaPreview}
												contentFit="cover"
												enablePreview={true}
											/>
										)}

										{/* Video Media Preview */}
										{!!report.mediaUrl && report.mediaType === "video" && (
											<TouchableOpacity
												style={[
													styles.reportVideoBtn,
													{ borderColor: colors.border },
												]}
												onPress={() => {
													// Played here, not handed to the browser.
													if (report.mediaUrl) setVideoUri(report.mediaUrl);
												}}
											>
												<Video size={18} color={colors.primary} />
												<Text
													style={{
														fontSize: 13,
														color: colors.primary,
														flex: 1 }}
												>
													{t("screens.shiftDetails.attachedVideo", {
														defaultValue: "Xem video đính kèm" })}
												</Text>
												<ExternalLink size={14} color={colors.textMuted} />
											</TouchableOpacity>
										)}

										{/* Location Preview Button */}
										{hasValidLoc && (
											<TouchableOpacity
												style={styles.reportLocationBtn}
												onPress={() => {
													setMapModalData({
														location: report.location!,
														title: `${typeLabel} - ${job?.title || ""}`,
														timestamp: formattedTime });
												}}
											>
												<MapPin size={13} color={colors.primary} />
												<Text
													style={[
														styles.reportLocationText,
														{ color: colors.primary },
													]}
												>
													{t("screens.shiftDetails.verifiedLocation", {
														defaultValue: "Vị trí đã ghi nhận" })}
												</Text>
											</TouchableOpacity>
										)}

										{/* Talk it over with the employer, under the report */}
										{!!report.id && (
											<ReportThread
												reportId={report.id}
												initialCount={report.messageCount ?? 0}
												type={report.type}
												createdAt={report.createdAt}
												note={report.message}
												title={job?.title}
												mediaUrl={report.mediaUrl}
												mediaType={report.mediaType}
												author={
													auth
														? {
																id: auth.user.id,
																name: auth.user.name,
																image: auth.user.image }
														: undefined
												}
											/>
										)}
									</View>
								);
							})}
						</View>
					)}
				</View>
			</ScrollView>

			{/* Check-in Modal */}
			<CheckInOutModal
				visible={showCheckInModal}
				mode="checkIn"
				onSubmit={handleCheckIn}
				onClose={() => setShowCheckInModal(false)}
			/>

			{/* Check-out Modal */}
			<CheckInOutModal
				visible={showCheckOutModal}
				mode="checkOut"
				onSubmit={handleCheckOut}
				onClose={() => setShowCheckOutModal(false)}
			/>

			{/* Confirm Shift Modal */}
			<ConfirmModal
				visible={showConfirmModal}
				variant="default"
				title={t("components.shiftCard.confirmShiftTitle", {
					defaultValue: "Xác nhận ca làm" })}
				description={t("components.shiftCard.confirmShiftModalDescription", {
					defaultValue:
						"Bạn xác nhận sẽ đi làm đúng giờ và hoàn thành tốt ca làm việc này?" })}
				onConfirm={handleConfirmShift}
				onCancel={() => setShowConfirmModal(false)}
			/>

			{/* Leave Shift Modal */}
			<ConfirmModal
				visible={showLeaveModal}
				variant="destructive"
				title={t("components.shiftCard.leaveShiftConfirmTitle", {
					defaultValue: "Rời ca làm?" })}
				description={t("components.shiftCard.leaveShiftConfirmBody", {
					defaultValue: "Bạn có chắc chắn muốn huỷ đăng ký và rời ca làm này?" })}
				confirmLabel={t("components.shiftCard.leaveShiftConfirmAction", {
					defaultValue: "Rời ca" })}
				onConfirm={handleLeave}
				onCancel={() => setShowLeaveModal(false)}
			>
				<View surface="transparent" style={styles.reasonWrap}>
					<Text style={[styles.reasonLabel, { color: colors.text }]}>
						{t("components.shiftCard.leaveReasonLabel", {
							defaultValue: "Lý do (tuỳ chọn):" })}
					</Text>
					<Input
						value={leaveReason}
						onChangeText={setLeaveReason}
						placeholder={t("components.shiftCard.leaveReasonPlaceholder", {
							defaultValue: "Nhập lý do gửi đến nhà tuyển dụng..." })}
						textarea={3}
						maxRows={4}
						maxLength={500}
					/>
				</View>
			</ConfirmModal>

			<VideoPreviewModal uri={videoUri} onClose={() => setVideoUri(null)} />

			{/* Map Fullscreen Modal */}
			{mapModalData && (
				<ReportLocationModal
					visible={!!mapModalData}
					onClose={() => setMapModalData(null)}
					location={mapModalData.location}
					title={mapModalData.title}
					timestamp={mapModalData.timestamp}
					address={mapModalData.address}
				/>
			)}
		</View>
	);
}

const styles = StyleSheet.create({
	shiftNotes: { marginTop: 8 },
	container: { flex: 1 },
	center: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		padding: 24,
		gap: 14 },
	errorTitle: { fontSize: 16, fontWeight: "700", textAlign: "center" },
	retryBtn: { minWidth: 140 },
	backBtn: { minWidth: 140, marginTop: 4 },
	headerBar: {
		paddingHorizontal: 12,
		paddingBottom: 12,
		borderBottomWidth: 1 },
	headerInner: {
		flexDirection: "row",
		alignItems: "center",
		width: "100%",
		maxWidth: 760,
		alignSelf: "center" },
	iconBtn: {
		width: 38,
		height: 38,
		borderRadius: 19,
		alignItems: "center",
		justifyContent: "center" },
	headerRightActions: {
		flexDirection: "row",
		alignItems: "center" },
	headerTitle: {
		flex: 1,
		fontSize: 17,
		fontWeight: "700",
		textAlign: "center" },
	content: { padding: 16, gap: 14 },
	desktopContent: {
		width: "100%",
		maxWidth: 760,
		alignSelf: "center" },
	card: {
		borderRadius: 16,
		borderWidth: 1,
		padding: 16,
		gap: 12,
		...shadow({
			color: "#000",
			offsetX: 0,
			offsetY: 1,
			opacity: 0.05,
			blur: 4 }) },
	flatSection: { gap: 12 },
	cardHeaderRow: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		gap: 8,
		flexWrap: "wrap" },
	cardBadgeRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
		flexWrap: "wrap" },
	statusBadge: {
		flexDirection: "row",
		alignItems: "center",
		gap: 4,
		paddingHorizontal: 8,
		paddingVertical: 3.5,
		borderRadius: 999,
		borderWidth: 1 },
	statusBadgeText: { fontSize: 12, fontWeight: "700" },
	shiftMainTitle: { fontSize: 18, fontWeight: "800", lineHeight: 24 },
	jobLinkRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
		marginTop: -4 },
	jobLinkText: { fontSize: 14, fontWeight: "600" },
	jobCardBtn: {
		flexDirection: "row",
		alignItems: "center",
		gap: 10,
		paddingHorizontal: 12,
		paddingVertical: 10,
		borderRadius: 12,
		borderWidth: 1,
		marginTop: 2 },
	jobCardBtnIconWrap: {
		width: 30,
		height: 30,
		borderRadius: 8,
		alignItems: "center",
		justifyContent: "center" },
	jobCardBtnContent: {
		flex: 1,
		gap: 2 },
	jobCardBtnTitle: {
		fontSize: 14,
		fontWeight: "700" },
	jobCardBtnSub: {
		fontSize: 12 },
	timeBlock: { gap: 6, marginTop: 4 },
	infoRow: { flexDirection: "row", alignItems: "center", gap: 8 },
	infoRowText: { fontSize: 14, fontWeight: "600" },
	payRow: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		paddingTop: 10,
		borderTopWidth: 1 },
	payLabel: { fontSize: 13, fontWeight: "500" },
	payValue: { fontSize: 17, fontWeight: "800" },
	actionBanner: {
		borderRadius: 14,
		borderWidth: 1,
		padding: 14,
		gap: 12 },
	actionBannerHead: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
	actionBannerText: { flex: 1, gap: 2 },
	actionBannerTitle: { fontSize: 15, fontWeight: "700" },
	actionBannerSub: { fontSize: 13, lineHeight: 18 },
	sectionTitle: { fontSize: 15, fontWeight: "700" },
	attendanceSection: { gap: 12 },
	titleIconRow: { flexDirection: "row", alignItems: "center", gap: 8 },
	reportActions: {
		flexDirection: "row",
		alignItems: "center",
		flexWrap: "wrap",
		gap: 14 },
	reportAction: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
		paddingVertical: 6 },
	reportActionText: { fontSize: 13, fontWeight: "700" },
	attendancePrompt: { gap: 10 },
	attendanceHint: { fontSize: 13, lineHeight: 18 },
	noticeBox: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		paddingHorizontal: 12,
		paddingVertical: 10,
		borderRadius: 10,
		borderWidth: 1 },
	noticeBoxText: { fontSize: 13, fontWeight: "600", flex: 1 },
	checkedInRow: { gap: 12 },
	actionBtnRow: { flexDirection: "row", alignItems: "center", gap: 10 },
	flexBtn: { flex: 1 },
	mapBtn: { flexDirection: "row", alignItems: "center", gap: 4 },
	mapBtnText: { fontSize: 13, fontWeight: "600" },
	placeName: { fontSize: 15, fontWeight: "700" },
	placeAddress: { fontSize: 13, lineHeight: 18 },
	employerRow: { flexDirection: "row", alignItems: "center", gap: 12 },
	employerAvatar: { width: 44, height: 44, borderRadius: 22 },
	employerInfo: { flex: 1, gap: 2 },
	employerName: { fontSize: 15, fontWeight: "700" },
	orgName: { fontSize: 13 },
	detailGrid: { gap: 10 },
	detailItem: { gap: 2 },
	detailLabel: { fontSize: 12, fontWeight: "500" },
	detailValueRow: { flexDirection: "row", alignItems: "center", gap: 6 },
	detailValue: { fontSize: 14, fontWeight: "600" },
	leaveRow: { paddingTop: 10, borderTopWidth: 1, alignItems: "flex-end" },
	leaveBtn: { borderRadius: 8 },
	countBadge: { paddingHorizontal: 7, paddingVertical: 1.5, borderRadius: 12 },
	countBadgeText: { fontSize: 12, fontWeight: "700" },
	emptyReportsBox: { paddingVertical: 16, alignItems: "center" },
	emptyReportsText: { fontSize: 13, textAlign: "center" },
	reportList: { gap: 12 },
	reportItem: { paddingBottom: 12, borderBottomWidth: 1, gap: 8 },
	reportItemHead: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between" },
	reportBadgeRow: { flexDirection: "row", alignItems: "center", gap: 6 },
	reportTypeBadge: {
		paddingHorizontal: 8,
		paddingVertical: 2,
		borderRadius: 6,
		borderWidth: 1 },
	reportTypeBadgeText: { fontSize: 11, fontWeight: "700" },
	reportMessage: { fontSize: 14, lineHeight: 20 },
	reportMediaPreview: {
		width: "100%",
		height: 180,
		borderRadius: 10,
		marginTop: 4 },
	reportVideoBtn: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		padding: 10,
		borderRadius: 8,
		borderWidth: 1 },
	reportLocationBtn: {
		flexDirection: "row",
		alignItems: "center",
		gap: 5,
		marginTop: 2 },
	reportLocationText: { fontSize: 12, fontWeight: "600" },
	reasonWrap: { gap: 6, marginTop: 8 },
	reasonLabel: { fontSize: 13, fontWeight: "600" },
	bankReminderDescription: {
		fontSize: 13,
		lineHeight: 19,
		marginTop: 2 },
	bankActionBtn: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 8,
		paddingVertical: 10,
		paddingHorizontal: 16,
		borderRadius: 12,
		marginTop: 6 },
	bankActionBtnText: {
		color: "#fff",
		fontSize: 14,
		fontWeight: "700" },
	bankInfoRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		marginTop: 4 },
	bankLogo: {
		width: 40,
		height: 40,
		borderRadius: 8 },
	bankLogoPlaceholder: {
		width: 40,
		height: 40,
		borderRadius: 8,
		alignItems: "center",
		justifyContent: "center" },
	bankInfoContent: {
		flex: 1,
		gap: 2 },
	bankName: {
		fontSize: 15,
		fontWeight: "700" },
	bankNumber: {
		fontSize: 13 } });
