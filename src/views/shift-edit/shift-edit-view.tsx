import { router, Stack, useLocalSearchParams, useNavigation } from "expo-router";
import {
	AlertTriangle,
	CalendarDays,
	Check,
	ChevronLeft,
	ChevronRight,
	Clock,
	DollarSign,
	LayoutGrid,
	Lock,
	MapPin,
	MapPinOff,
	Users,
	X,
	XCircle,
	Zap } from "lucide-react-native";
import { useState } from "react";
import {
	KeyboardAvoidingView,
	Platform,
	Pressable,
	ScrollView,
	StyleSheet,
	TouchableOpacity,
	useWindowDimensions,
} from "react-native";
import useResponsive from "@/hooks/responsive.hook";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import BottomStickyContainer from "@/components/bottom-sticky-container";
import FormField from "@/components/form-field";
import RecurrenceActionModal from "@/components/recurrence-action-modal";
import LoadingScreen from "@/components/screens/Loading";
import { Button } from "@/components/ui/button";
import DateTimePicker from "@/components/ui/DateTimePicker";
import { Input } from "@/components/ui/input";
import ModalUI from "@/components/ui/modal";
import { Switch } from "@/components/ui/switch";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useTheme } from "@/hooks/contexts/theme.context";
import usePlatform from "@/hooks/platform.hook";
import { goBackOrHome } from "@/hooks/useDefaultScreenOptions";
import useTranslate from "@/hooks/translate.hook";
import DateServices from "@/services/date.service";
import NumberService from "@/services/Number";
import useShiftEditView from "./shift-edit-view.hook";

const { addCommaToNumber } = NumberService;

/**
 * Editing a shift that already exists — only what does not change the deal a
 * worker took. The hours and the pay are shown, not edited: to change those
 * the employer cancels the shift from here and posts a new one.
 */
import { canBeUrgent, useUrgentWindowHours } from "@/features/shift/urgent";
export default function ShiftEditView() {
	const { isDesktop } = useResponsive();
	const params = useLocalSearchParams<{
		shiftId: string;
		from?: string;
		jobId?: string;
	}>();
	const navigation = useNavigation();

	const urgentWindowHours = useUrgentWindowHours();
	const { t } = useTranslate("view:shiftEdit.");
	const { colors, isDark } = useTheme();
	const { isIOS } = usePlatform();
	const insets = useSafeAreaInsets();
	const [footerHeight, setFooterHeight] = useState(0);
	const {
		shiftId,
		formData,
		isLoading,
		startTime,
		endTime,
		lockTime,
		duration,
		totalAmount,
		maxTotalAmount,
		isSaving,
		canSave,
		patchForm,
		handleSave,
		workerCount,
		canCancel,
		cancelReason,
		setCancelReason,
		showRecurrenceDialog,
		setShowRecurrenceDialog,
		performUpdate,
		showCancelConfirm,
		setShowCancelConfirm,
		handleCancelShift,
		showRecurrenceCancel,
		setShowRecurrenceCancel,
		performCancel,
		isCancelling,
		jobPlaces,
		jobId,
		maxPaymentError,
	} = useShiftEditView();

	const handleBack = () => {
		const navState = navigation.getState();
		const prevRoute =
			navState?.routes && navState.index > 0
				? navState.routes[navState.index - 1]
				: undefined;

		const isPreviousShiftDetail =
			params.from === "shift_detail" ||
			prevRoute?.name === "shifts/[shiftId]/index";

		const isPreviousShiftList =
			params.from === "shift_list" ||
			prevRoute?.name === "[id]/shifts";

		if (isPreviousShiftDetail || isPreviousShiftList) {
			if (router.canGoBack()) {
				router.back();
			} else if (isPreviousShiftList) {
				const targetJobId = params.jobId || jobId;
				if (targetJobId) {
					router.replace(`/employer/jobs/${targetJobId}/shifts`);
				} else {
					router.replace(`/employer/shifts/${shiftId}`);
				}
			} else {
				router.replace(`/employer/shifts/${shiftId}`);
			}
		} else {
			router.replace(`/employer/shifts/${shiftId}`);
		}
	};

	const selectedPlace =
		(formData?.jobPlaceId
			? jobPlaces.find(
					(p) => p.id === formData.jobPlaceId || p.placeId === formData.jobPlaceId,
				)
			: jobPlaces.length === 1
				? jobPlaces[0]
				: null) ?? (formData as any)?.place;

	if (isLoading || !formData) return <LoadingScreen />;

	return (
		<View style={styles.container}>
			<Stack.Screen
				options={{
					headerTitle: "",
					headerLeft: () => (
						<Pressable
							onPress={handleBack}
							hitSlop={{ top: 15, bottom: 15, left: 15, right: 150 }}
							accessibilityRole="button"
							accessibilityLabel={t("common:cancel", { defaultValue: "Quay lại" })}
							style={Platform.OS === "web" ? { paddingHorizontal: 12 } : undefined}
						>
							<ChevronLeft color={colors.primary} />
						</Pressable>
					),
				}}
			/>
			<KeyboardAvoidingView
				behavior={isIOS ? "padding" : undefined}
				style={styles.container}
			>
				<ScrollView
					contentContainerStyle={[
						styles.scrollContent,
						{
							paddingTop: isDesktop ? 16 : 16 + (isIOS ? 0 : insets.top),
							paddingBottom: footerHeight + insets.bottom },
					]}
					keyboardShouldPersistTaps="handled"
				>
					{isDesktop && (
						<View surface="transparent" style={styles.desktopHeader}>
							<Pressable
								onPress={handleBack}
								accessibilityRole="button"
								accessibilityLabel={t("common:cancel", { defaultValue: "Quay lại" })}
								style={styles.backBtn}
							>
								<ChevronLeft size={24} color={colors.primary} />
							</Pressable>
							<Text style={[styles.desktopHeaderTitle, { color: colors.text }]}>
								{t("title")}
							</Text>
							<View style={{ width: 40 }} />
						</View>
					)}
					<View surface="transparent" style={styles.desktopWrap}>
					<View surface="transparent" style={styles.headerBlock}>
						<Text variant="subheading" style={styles.headerTitle}>
							{t("title")}
						</Text>
						<Text variant="muted" style={styles.headerDesc}>
							{t("description")}
						</Text>
					</View>

					{/* A change here can reach the whole series */}
					{!!formData.recurrenceId && (
						<View
							surface="transparent"
							style={[
								styles.notice,
								{
									backgroundColor: colors.primarySubtle,
									borderColor: colors.primary + "40" },
							]}
						>
							<AlertTriangle size={16} color={colors.primary} />
							<Text style={[styles.noticeText, { color: colors.primary }]}>
								{t("recurrenceNotice")}
							</Text>
						</View>
					)}

					{/* What the workers took the shift for: shown, not edited */}
					<View
						surface="transparent"
						style={styles.fixedCard}
					>
						<View surface="transparent" style={styles.fixedHead}>
							<Lock size={14} color={colors.textMuted} />
							<Text style={[styles.fixedTitle, { color: colors.textMuted }]}>
								{t("fixedTitle")}
							</Text>
						</View>
						<View surface="transparent" style={styles.fixedRow}>
							<CalendarDays size={15} color={colors.textMuted} />
							<Text style={styles.fixedValue}>
								{startTime
									? DateServices.format({
											date: startTime.toDate(),
											template: "date" })
									: ""}
							</Text>
						</View>
						<View surface="transparent" style={styles.fixedRow}>
							<Clock size={15} color={colors.textMuted} />
							<Text style={styles.fixedValue}>
								{startTime
									? DateServices.format({
											date: startTime.toDate(),
											template: "time" })
									: ""}
								{" – "}
								{endTime
									? DateServices.format({
											date: endTime.toDate(),
											template: "time" })
									: ""}
							</Text>
							{!!duration && (
								<View
									surface="transparent"
									style={[
										styles.durationBadge,
										{ backgroundColor: colors.primary + "18" },
									]}
								>
									<Text
										style={[styles.durationText, { color: colors.primary }]}
									>
										{duration}
									</Text>
								</View>
							)}
						</View>
						{formData.paymentAmount != null && (
							<View surface="transparent" style={styles.fixedRow}>
								<DollarSign size={15} color={colors.textMuted} />
								<Text style={styles.fixedValue}>
									{formData.maxPaymentAmount != null && formData.maxPaymentAmount > formData.paymentAmount
										? `${addCommaToNumber(formData.paymentAmount)} - ${addCommaToNumber(formData.maxPaymentAmount)} đ / ${t("person", { defaultValue: "người" })}`
										: t("perPerson", {
												amount: addCommaToNumber(formData.paymentAmount) })}
								</Text>
							</View>
						)}
						<View
							surface="transparent"
							style={[styles.fixedRow, { alignItems: "flex-start" }]}
						>
							{selectedPlace ? (
								<MapPin
									size={15}
									color={colors.textMuted}
									style={{ marginTop: 2 }}
								/>
							) : (
								<MapPinOff
									size={15}
									color={colors.textMuted}
									style={{ marginTop: 2 }}
								/>
							)}
							<View surface="transparent" style={{ flex: 1, gap: 2 }}>
								<Text style={styles.fixedValue}>
									{selectedPlace
										? selectedPlace.name || selectedPlace.address
										: t("noPlace", { defaultValue: "Chưa gắn địa điểm" })}
								</Text>
								{selectedPlace?.name && selectedPlace?.address ? (
									<Text variant="muted" style={{ fontSize: 13, lineHeight: 18 }}>
										{selectedPlace.address}
									</Text>
								) : null}
							</View>
						</View>
						<Text variant="muted" style={styles.hint}>
							{t("fixedNotice")}
						</Text>
						{canCancel && (
							<Button
								onPress={() => setShowCancelConfirm(true)}
								variant="outline"
								size="sm"
								loading={isCancelling}
								disabled={isCancelling || isSaving}
								icon={<XCircle size={15} color={colors.danger} />}
								style={{ borderColor: colors.danger + "66" }}
								textStyle={{ color: colors.danger }}
								label={t("cancelShift")}
							/>
						)}
					</View>

					<FormField label={t("shiftNotes")}>
						<Input
							value={formData.notes ?? ""}
							onChangeText={(v) => patchForm({ notes: v })}
							placeholder={t("shiftNotesPlaceholder")}
							textarea={4}
							maxRows={10}
							maxLength={1000}
						/>
					</FormField>

					<FormField label={t("numberOfWorkers")}>
						<Input
							value={formData.numberOfWorkers?.toString() ?? ""}
							onChangeText={(v) =>
								patchForm({
									numberOfWorkers: v ? parseInt(v, 10) : null })
							}
							keyboardType="number-pad"
							placeholder="0"
							leftIcon={<Users size={14} color={colors.textMuted} />}
						/>
					</FormField>

					<FormField
						label={t("maxPaymentAmount")}
						errorMessage={maxPaymentError ?? undefined}
					>
						<Input
							value={
								formData.maxPaymentAmount
									? formData.maxPaymentAmount.toLocaleString("vi-VN")
									: ""
							}
							onChangeText={(v) => {
								const digits = v.replace(/[^0-9]/g, "");
								patchForm({
									maxPaymentAmount: digits ? parseInt(digits, 10) : null });
							}}
							containerStyle={
								maxPaymentError ? { borderColor: colors.danger } : undefined
							}
							keyboardType="number-pad"
							placeholder={t("maxPaymentAmountPlaceholder")}
							leftIcon={<DollarSign size={14} color={colors.textMuted} />}
						/>
					</FormField>

					<Button
						// A page, not a modal: it is a list to edit, not a question.
						onPress={() => router.push(`/employer/shifts/${shiftId}/slots`)}
						variant="outline"
						icon={<LayoutGrid size={16} color={colors.primary} />}
						textStyle={{ color: colors.primary }}
						label={t("manageSlots")}
					/>


					<View
						surface="surface"
						style={[styles.settingsCard, { borderColor: colors.border }]}
					>
						<View surface="transparent" style={styles.settingsRow}>
							<View surface="transparent" style={styles.settingsLabel}>
								<Users size={14} color={colors.textMuted} />
								<Text style={styles.settingsLabelText}>
									{t("approvalRequired")}
								</Text>
							</View>
							<Switch
								checked={formData.approvalRequired || false}
								onCheckedChange={(v) => patchForm({ approvalRequired: v })}
							/>
						</View>

						{/* Still findable once started, for as long as it runs.
                            Hidden until the shift is within the
                            `urgent_shift_window_hours` setting of its start, and
                            never for a shift in a series. (A shift can only be
                            urgent once inside that window, so one that is on
                            always still shows its switch.) */}
						{canBeUrgent({
							startTime: formData.startTime,
							endTime: formData.endTime,
							recurring: !!formData.recurrenceId,
							windowHours: urgentWindowHours }) && (
							<View surface="transparent" style={styles.settingsRow}>
								<View
									surface="transparent"
									style={[styles.settingsLabel, { flex: 1 }]}
								>
									<Zap size={14} color={colors.danger} />
									<View surface="transparent" style={{ flex: 1 }}>
										<Text style={styles.settingsLabelText}>
											{t("isUrgent")}
										</Text>
										<Text variant="muted" style={styles.hint}>
											{t("isUrgentHint")}
										</Text>
									</View>
								</View>
								<Switch
									checked={formData.isUrgent || false}
									onCheckedChange={(v) => patchForm({ isUrgent: v })}
								/>
							</View>
						)}

						<FormField label={t("lockTime")}>
							<Text variant="muted" style={styles.hint}>
								{t("lockTimeHint")}
							</Text>
							<DateTimePicker
								mode="datetime"
								value={lockTime?.toDate() ?? null}
								onChange={(val) => patchForm({ lockTime: val.toISOString() })}
							/>
						</FormField>
					</View>

					{!!totalAmount && totalAmount > 0 && (
						<View
							surface="transparent"
							style={[
								styles.totalBox,
								{
									backgroundColor: colors.success + "12",
									borderColor: colors.success + "40" },
							]}
						>
							<View surface="transparent" style={styles.totalRow}>
								<Text style={[styles.totalLabel, { color: colors.success }]}>
									{t("totalCost")}
								</Text>
								<Text style={[styles.totalAmount, { color: colors.success }]}>
									{maxTotalAmount != null && totalAmount != null
										? `${addCommaToNumber(totalAmount)} - ${addCommaToNumber(maxTotalAmount)} đ`
										: `${addCommaToNumber(totalAmount)} đ`}
								</Text>
							</View>
							{!!formData.numberOfWorkers &&
								!!formData.paymentAmount &&
								formData.numberOfWorkers > 1 && (
									<Text variant="caption">
										{t("totalBreakdown", {
											workers: formData.numberOfWorkers,
											amount: formData.maxPaymentAmount != null && formData.maxPaymentAmount > formData.paymentAmount
												? `${addCommaToNumber(formData.paymentAmount)} - ${addCommaToNumber(formData.maxPaymentAmount)}`
												: addCommaToNumber(formData.paymentAmount) })}
									</Text>
								)}
						</View>
					)}
					</View>
				</ScrollView>
			</KeyboardAvoidingView>

			<BottomStickyContainer
				onHeightChange={setFooterHeight}
				handlePadding={false}
				liftWithKeyboard={false}
			>
				<View surface="transparent" style={styles.footerRow}>
					<Button
						onPress={handleBack}
						variant="outline"
						disabled={isSaving}
						style={styles.footerBtn}
						label={t("common:cancel")}
					/>
					<Button
						onPress={handleSave}
						loading={isSaving}
						disabled={!canSave}
						style={styles.footerBtn}
						label={t("save")}
					/>
				</View>
			</BottomStickyContainer>

			{/* Not a plain confirm: the reason is what the workers are told. */}
			{/* Always mounted, shown by `visible`, so it fades out too. */}
			<ModalUI
				visible={showCancelConfirm}
				mode="popup"
				onVisibleChange={(open) => !open && setShowCancelConfirm(false)}
			>
				<Text variant="subheading" style={styles.popupTitle}>
					{t("cancelTitle")}
				</Text>
				<Text variant="muted" style={styles.popupBody}>
					{workerCount > 0
						? t("cancelDescriptionWorkers", { count: workerCount })
						: t("cancelDescription")}
				</Text>
				<FormField label={t("cancelReason")}>
					<Input
						value={cancelReason}
						onChangeText={setCancelReason}
						placeholder={t("cancelReasonPlaceholder")}
						textarea={3}
						maxLength={500}
						autoFocus
					/>
				</FormField>
				<View surface="transparent" style={styles.popupActions}>
					<Button
						variant="outline"
						size="sm"
						style={styles.popupAction}
						label={t("cancelKeep")}
						onPress={() => setShowCancelConfirm(false)}
					/>
					<Button
						variant="destructive"
						size="sm"
						style={styles.popupAction}
						label={t("cancelShift")}
						onPress={handleCancelShift}
					/>
				</View>
			</ModalUI>

			{showRecurrenceCancel && (
				<RecurrenceActionModal
					kind="delete"
					isLoading={isCancelling}
					onClose={() => {
						if (isCancelling) return;
						setShowRecurrenceCancel(false);
					}}
					onAction={performCancel}
				/>
			)}

			{showRecurrenceDialog && (
				<RecurrenceActionModal
					kind="update"
					isLoading={isSaving}
					onClose={() => {
						if (isSaving) return;
						setShowRecurrenceDialog(false);
					}}
					onAction={performUpdate}
				/>
			)}

		</View>
	);
}

const styles = StyleSheet.create({
	container: { flex: 1 },
	scrollContent: { paddingHorizontal: 16, gap: 16 },
	headerBlock: { gap: 2 },
	headerTitle: { fontSize: 18 },
	headerDesc: { fontSize: 13 },

	notice: {
		flexDirection: "row",
		alignItems: "flex-start",
		gap: 8,
		padding: 12,
		borderWidth: 1,
		borderRadius: 8 },
	noticeText: { flex: 1, fontSize: 13, fontWeight: "500", lineHeight: 18 },

	fixedCard: {
		width: "100%",
		paddingHorizontal: 16,
		paddingVertical: 8,
		gap: 10,
	},
	fixedHead: { flexDirection: "row", alignItems: "center", gap: 6 },
	fixedTitle: {
		fontSize: 12,
		fontWeight: "700",
		letterSpacing: 0.4,
		textTransform: "uppercase" },
	fixedRow: { flexDirection: "row", alignItems: "center", gap: 8 },
	fixedValue: { fontSize: 15, fontWeight: "600" },
	durationBadge: {
		paddingHorizontal: 8,
		paddingVertical: 2,
		borderRadius: 99 },
	durationText: { fontSize: 11, fontWeight: "600" },

	hint: { fontSize: 12, lineHeight: 16 },

	settingsCard: {
		borderWidth: StyleSheet.hairlineWidth,
		borderRadius: 10,
		padding: 14,
		gap: 14 },
	settingsRow: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		gap: 12 },
	settingsLabel: { flexDirection: "row", alignItems: "center", gap: 8 },
	settingsLabelText: { fontSize: 14, fontWeight: "500" },

	totalBox: { padding: 14, borderWidth: 1, borderRadius: 10, gap: 4 },
	totalRow: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "center" },
	totalLabel: { fontSize: 13, fontWeight: "500" },
	totalAmount: { fontSize: 16, fontWeight: "700" },

	popupTitle: { fontWeight: "700", marginBottom: 8 },
	popupBody: { fontSize: 14, lineHeight: 20, marginBottom: 12 },
	popupActions: { flexDirection: "row", gap: 10, marginTop: 16 },
	popupAction: { flex: 1 },

	desktopHeader: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		width: "100%",
		maxWidth: 720,
		alignSelf: "center",
		marginBottom: 8 },
	desktopHeaderTitle: {
		fontSize: 18,
		fontWeight: "700" },
	backBtn: {
		width: 40,
		height: 40,
		borderRadius: 20,
		alignItems: "center",
		justifyContent: "center" },
	desktopWrap: {
		width: "100%",
		maxWidth: 720,
		alignSelf: "center",
		gap: 16 },
	footerRow: { flexDirection: "row", gap: 12, width: "100%", maxWidth: 720, alignSelf: "center" },
	footerBtn: { flex: 1 },

													modalFooter: {
		marginTop: 12,
		paddingTop: 8,
		borderTopWidth: StyleSheet.hairlineWidth,
		borderTopColor: "rgba(0,0,0,0.08)" } });

