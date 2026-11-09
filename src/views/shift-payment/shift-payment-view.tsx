import { FlashList } from "@shopify/flash-list";
import { router, Stack } from "expo-router";
import {
	BanknoteX,
	Check,
	CheckCheck,
	Info,
	Search,
	Wallet,
	X,
} from "lucide-react-native";
import { useState } from "react";
import {
	ActivityIndicator,
	RefreshControl,
	StyleSheet,
	TextInput,
	TouchableOpacity,
	useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import DesktopBackBar from "@/components/desktop-back-bar";
import { ConfirmModal } from "@/components/modals/Confirm";
import LoadingScreen from "@/components/screens/Loading";
import { Button } from "@/components/ui/button";
import Image from "@/components/ui/image";
import { Input } from "@/components/ui/input";
import ModalUI from "@/components/ui/modal";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import {
	ShiftPaymentStatusTypes,
	type ShiftPaymentWorkerType,
} from "@/features/shift-payment/shift-payment.type";
import {
	formatVnd,
	parseAmountInput,
	transferDescription,
} from "@/features/shift-payment/vietqr";
import { useTheme } from "@/hooks/contexts/theme.context";
import usePlatform from "@/hooks/platform.hook";
import useTranslate from "@/hooks/translate.hook";
import PaySheet from "@/views/shift-payment/components/pay-sheet";
import useShiftPaymentView from "@/views/shift-payment/shift-payment-view.hook";

/**
 * The search box, as the page's header title. A component of its own, at the
 * top level, so the header re-rendering on each keystroke keeps the same
 * input — and the focus with it.
 */
const HeaderSearch = ({
	value,
	onChange,
	placeholder,
}: {
	value: string;
	onChange: (text: string) => void;
	placeholder: string;
}) => {
	const { colors, isDark } = useTheme();
	const { width } = useWindowDimensions();
	return (
		<View
			surface="transparent"
			style={[
				styles.search,
				// Room for the back arrow on the left, and no wider than a phone's.
				{
					width: Math.min(width - 96, 520),
					borderColor: colors.border,
					backgroundColor: isDark ? colors.surface : "#ffffff",
				},
			]}
		>
			<Search size={16} color={colors.textMuted} />
			<TextInput
				style={[styles.searchInput, { color: colors.text }]}
				placeholder={placeholder}
				placeholderTextColor={colors.textMuted}
				value={value}
				onChangeText={onChange}
			/>
			{!!value && (
				<TouchableOpacity
					onPress={() => onChange("")}
					hitSlop={8}
					accessibilityRole="button"
				>
					<X size={16} color={colors.textMuted} />
				</TouchableOpacity>
			)}
		</View>
	);
};

/**
 * Everyone on one shift and what they are owed for it.
 *
 * Laid out like the other two payment screens: a total at the top, then a
 * card per person with the amount on the right and the action underneath.
 * People can be found by name and ticked, and the ticked ones marked paid or
 * given a new amount together from the bar at the bottom.
 */
const ShiftPaymentView = () => {
	const { t } = useTranslate("view:shiftPayments.");
	const { colors } = useTheme();
	const { isIOS } = usePlatform();
	const insets = useSafeAreaInsets();

	const {
		shift,
		workers,
		hasAnyWorkers,
		totals,
		isLoading,
		hasFailed,
		isRefreshing,
		handleRefresh,
		reload,
		payingWorker,
		amount,
		setAmount,
		isRecording,
		sheetError,
		openPaySheet,
		closePaySheet,
		handleRecordPayment,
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
	} = useShiftPaymentView();

	const [showBulkPaid, setShowBulkPaid] = useState(false);
	/** The confirmation is for everyone on the shift rather than a selection. */
	const [isPayAll, setIsPayAll] = useState(false);
	const [showBulkAmount, setShowBulkAmount] = useState(false);
	const [bulkAmount, setBulkAmount] = useState(0);
	const [bulkReason, setBulkReason] = useState("");

	// iOS gets the stack header; Android has none, so the title clears the
	// status bar itself.
	const headerPadding = 16 + (isIOS ? 0 : insets.top);

	if (isLoading && !shift) return <LoadingScreen />;

	if (hasFailed && !shift) {
		return (
			<>
				<DesktopBackBar />
				<View style={[styles.centered, { paddingTop: headerPadding }]}>
					<Wallet size={34} color={colors.textMuted} />
					<Text variant="subheading" style={styles.emptyTitle}>
						{t("loadFailedTitle")}
					</Text>
					<Text variant="muted" style={styles.emptyDescription}>
						{t("loadFailedDescription")}
					</Text>
					<Button variant="outline" label={t("retry")} onPress={reload} />
				</View>
			</>
		);
	}

	// What "mark paid" would actually record: unpaid people with a figure —
	// out of the selection, or out of everyone for the pay-all button.
	const scope = isPayAll ? allWorkers : selected;
	const payable = scope.filter(
		(w) =>
			w.payment.paymentStatus !== ShiftPaymentStatusTypes.Paid &&
			w.payment.defaultAmount > 0,
	);
	const noFigure = scope.filter(
		(w) =>
			w.payment.paymentStatus !== ShiftPaymentStatusTypes.Paid &&
			w.payment.defaultAmount === 0,
	);
	const payableTotal = payable.reduce(
		(sum, w) => sum + w.payment.defaultAmount,
		0,
	);
	const unpaidCount = allWorkers.filter(
		(w) =>
			w.payment.paymentStatus !== ShiftPaymentStatusTypes.Paid &&
			w.payment.defaultAmount > 0,
	).length;
	// For the amount popup: whom the new figure moves, and which way.
	const raised = selected.filter(
		(w) =>
			bulkAmount > 0 &&
			w.payment.defaultAmount > 0 &&
			bulkAmount > w.payment.defaultAmount,
	).length;
	const cut = selected.filter(
		(w) =>
			bulkAmount > 0 &&
			w.payment.defaultAmount > 0 &&
			bulkAmount < w.payment.defaultAmount,
	).length;

	const renderWorker = ({ item }: { item: ShiftPaymentWorkerType }) => {
		const { payment, bankAccount } = item;
		const isPaid = payment.paymentStatus === ShiftPaymentStatusTypes.Paid;
		const isSelected = selectedIds.has(item.user.id);
		return (
			<View
				surface="transparent"
				style={[
					styles.card,
					{ borderColor: isSelected ? colors.primary : colors.border },
					isSelected && { backgroundColor: colors.primarySubtle },
				]}
			>
				{/* Tapping the person ticks them; the button below still pays one. */}
				<TouchableOpacity
					style={styles.cardHead}
					onPress={() => toggleSelect(item.user.id)}
					activeOpacity={0.7}
					accessibilityRole="checkbox"
					accessibilityState={{ checked: isSelected }}
				>
					<View
						surface="transparent"
						style={[
							styles.checkbox,
							{ borderColor: isSelected ? colors.primary : colors.border },
							isSelected && { backgroundColor: colors.primary },
						]}
					>
						{isSelected && <Check size={12} color="#fff" />}
					</View>
					<Image source={item.user.image} style={styles.avatar} />
					<View surface="transparent" style={styles.cardText}>
						<Text style={styles.name} numberOfLines={1}>
							{item.user.name}
						</Text>
						{bankAccount ? (
							<Text
								style={[styles.bank, { color: colors.textMuted }]}
								numberOfLines={1}
							>
								{bankAccount.bank.shortName ?? bankAccount.bank.name} ·{" "}
								{bankAccount.number}
							</Text>
						) : (
							// Shown, never hidden — otherwise the employer loses track of
							// who they still owe.
							<View surface="transparent" style={styles.noAccountRow}>
								<BanknoteX size={13} color={colors.warning} />
								<Text style={[styles.bank, { color: colors.warning }]}>
									{t("noBankAccountShort")}
								</Text>
							</View>
						)}
					</View>
					{/* Trusts \`paymentStatus\` over the arithmetic: an employer can
              settle up some other way and mark the worker done. */}
					{isPaid ? (
						<View surface="transparent" style={styles.paidRow}>
							<Check size={14} color={colors.success} />
							<Text style={[styles.paidText, { color: colors.success }]}>
								{t("settled")}
							</Text>
						</View>
					) : (
						<Text style={[styles.amount, { color: colors.warning }]}>
							{formatVnd(payment.remainingAmount)}
						</Text>
					)}
				</TouchableOpacity>

				<View
					surface="transparent"
					style={[styles.cardActions, { borderTopColor: colors.border }]}
				>
					{/* Offered with no bank account too: the sheet cannot show a QR
              then, but recording a payment made some other way still works. */}
					<Button
						onPress={() => openPaySheet(item)}
						size="sm"
						variant={isPaid ? "outline" : undefined}
						style={[
							styles.payAction,
							!isPaid && { backgroundColor: colors.success },
						]}
						icon={
							<Wallet
								size={14}
								color={isPaid ? colors.text : colors.background}
							/>
						}
						label={isPaid ? t("editPayment") : t("pay")}
						textStyle={[
							styles.payLabel,
							!isPaid && { color: colors.background },
						]}
					/>
				</View>
			</View>
		);
	};

	return (
		<View style={styles.container}>
			{/* The stack header, search included, is hidden on desktop, so the bar
          carries the search beside the back arrow there. */}
			<DesktopBackBar
				right={
					hasAnyWorkers ? (
						<HeaderSearch
							value={search}
							onChange={setSearch}
							placeholder={t("bulk.searchPlaceholder")}
						/>
					) : null
				}
			/>
			{/* Finding someone by name or username, in the header beside the back
          arrow rather than taking a row of the page. */}
			<Stack.Screen
				options={{
					headerTitleAlign: "left",
					headerTitle: () =>
						hasAnyWorkers ? (
							<HeaderSearch
								value={search}
								onChange={setSearch}
								placeholder={t("bulk.searchPlaceholder")}
							/>
						) : null,
				}}
			/>
			<FlashList
				data={workers}
				keyExtractor={(item) => item.user.id}
				extraData={selectedIds}
				contentContainerStyle={{
					paddingHorizontal: 16,
					paddingTop: headerPadding,
					// Room for the selection bar when it is up.
					paddingBottom: 16 + insets.bottom + (selected.length > 0 ? 88 : 0),
				}}
				ItemSeparatorComponent={() => (
					<View surface="transparent" style={{ height: 10 }} />
				)}
				refreshControl={
					<RefreshControl
						refreshing={isRefreshing}
						onRefresh={handleRefresh}
						tintColor={colors.primary}
						colors={[colors.primary]}
					/>
				}
				ListHeaderComponent={
					<View surface="transparent" style={styles.header}>
						<View surface="transparent" style={styles.cardText}>
							<Text variant="subheading" numberOfLines={1}>
								{t("title")}
							</Text>
							{!!shift?.jobTitle && (
								<Text
									style={[styles.bank, { color: colors.textMuted }]}
									numberOfLines={1}
								>
									{shift.jobTitle}
								</Text>
							)}
						</View>
						{!!totals && (
							<View surface="transparent" style={styles.totalBox}>
								<Text style={[styles.totalLabel, { color: colors.textMuted }]}>
									{t("remainingLabel")}
								</Text>
								<Text style={[styles.total, { color: colors.warning }]}>
									{formatVnd(totals.remainingAmount)}
								</Text>
								<Text style={[styles.bank, { color: colors.textMuted }]}>
									{t("totals", {
										transferred: formatVnd(totals.transferredAmount),
										total: formatVnd(totals.defaultAmount),
										remaining: formatVnd(totals.remainingAmount),
									})}
								</Text>
							</View>
						)}
						{/* The shift behind these amounts — who is on it, when, what it
                pays. The same button the other payment screens carry. */}
						{!!shift && (
							<TouchableOpacity
								onPress={() => router.push(`/employer/shifts/${shift.id}`)}
								activeOpacity={0.7}
								accessibilityRole="button"
								style={[styles.detailBtn, { borderColor: colors.border }]}
							>
								<Info size={14} color={colors.textMuted} />
								<Text style={[styles.detailLabel, { color: colors.textMuted }]}>
									{t("shiftDetail")}
								</Text>
							</TouchableOpacity>
						)}
						{/* Everyone still owed, in one go — the common case once a shift
                is over and everyone was paid the same way. */}
						{unpaidCount > 0 && (
							<Button
								size="sm"
								onPress={() => {
									setIsPayAll(true);
									setShowBulkPaid(true);
								}}
								disabled={isBulkRecording}
								icon={<CheckCheck size={16} color={colors.background} />}
								label={t("bulk.markAllPaid", { count: unpaidCount })}
								style={[styles.payAllBtn, { backgroundColor: colors.success }]}
								textStyle={{ color: colors.background, fontWeight: "700" }}
							/>
						)}
					</View>
				}
				ListEmptyComponent={
					<View surface="transparent" style={styles.centered}>
						<Wallet size={34} color={colors.textMuted} />
						<Text variant="subheading" style={styles.emptyTitle}>
							{hasAnyWorkers ? t("bulk.noResults") : t("emptyTitle")}
						</Text>
						{!hasAnyWorkers && (
							<Text variant="muted" style={styles.emptyDescription}>
								{t("emptyDescription")}
							</Text>
						)}
					</View>
				}
				renderItem={renderWorker}
			/>

			{/* What to do with everyone ticked */}
			{selected.length > 0 && (
				<View
					surface="surface"
					style={[
						styles.bulkBar,
						{
							borderTopColor: colors.border,
							paddingBottom: 12 + insets.bottom,
						},
					]}
				>
					<View surface="transparent" style={styles.bulkInfo}>
						<Text style={[styles.bulkCount, { color: colors.text }]}>
							{t("bulk.selected", { count: selected.length })}
						</Text>
						{/* Ticking the rest happens here, once someone is ticked — a row is
                ticked by tapping it. */}
						<View surface="transparent" style={styles.bulkLinks}>
							{!isAllSelected && workers.length > 0 && (
								<TouchableOpacity
									onPress={toggleSelectAll}
									hitSlop={8}
									accessibilityRole="button"
								>
									<Text style={[styles.bulkClear, { color: colors.primary }]}>
										{t("bulk.selectAll")}
									</Text>
								</TouchableOpacity>
							)}
							<TouchableOpacity
								onPress={clearSelection}
								hitSlop={8}
								accessibilityRole="button"
							>
								<Text style={[styles.bulkClear, { color: colors.textMuted }]}>
									{t("bulk.deselectAll")}
								</Text>
							</TouchableOpacity>
						</View>
					</View>
					{isBulkRecording ? (
						<ActivityIndicator color={colors.primary} />
					) : (
						<View surface="transparent" style={styles.bulkActions}>
							<Button
								size="sm"
								variant="outline"
								style={styles.bulkBtn}
								label={t("bulk.changeAmount")}
								onPress={() => {
									setBulkAmount(0);
									setBulkReason("");
									setShowBulkAmount(true);
								}}
							/>
							<Button
								size="sm"
								style={[styles.bulkBtn, { backgroundColor: colors.success }]}
								textStyle={{ color: colors.background }}
								label={t("bulk.markPaid")}
								disabled={payable.length === 0}
								onPress={() => {
									setIsPayAll(false);
									setShowBulkPaid(true);
								}}
							/>
						</View>
					)}
				</View>
			)}

			<ConfirmModal
				visible={showBulkPaid}
				title={t("bulk.markPaidTitle", { count: payable.length })}
				description={[
					t("bulk.markPaidBody", { total: formatVnd(payableTotal) }),
					noFigure.length > 0
						? t("bulk.markPaidSkipped", { count: noFigure.length })
						: "",
				]
					.filter(Boolean)
					.join("\n\n")}
				confirmLabel={t("bulk.markPaid")}
				onConfirm={() => {
					setShowBulkPaid(false);
					if (isPayAll) markAllPaid();
					else markSelectedPaid();
				}}
				onCancel={() => setShowBulkPaid(false)}
			/>

			{/* Always mounted, shown by `visible`, so it fades out too. */}
			<ModalUI
				visible={showBulkAmount}
				mode="popup"
				onVisibleChange={(open) => !open && setShowBulkAmount(false)}
			>
				<Text variant="subheading" style={styles.popupTitle}>
					{t("bulk.changeAmountTitle", { count: selected.length })}
				</Text>
				<Text variant="muted" style={styles.popupBody}>
					{t("bulk.changeAmountBody")}
				</Text>
				<View surface="transparent" style={styles.popupField}>
					<Text variant="muted" style={styles.popupLabel}>
						{t("amountLabel")}
					</Text>
					<Input
						value={bulkAmount ? String(bulkAmount) : ""}
						onChangeText={(text) => setBulkAmount(parseAmountInput(text))}
						keyboardType="number-pad"
						placeholder="0"
						suffix="đ"
						autoFocus
					/>
					{bulkAmount > 0 && (raised > 0 || cut > 0) && (
						<Text variant="muted" style={styles.popupHint}>
							{[
								raised > 0 ? t("bulk.raised", { count: raised }) : "",
								cut > 0 ? t("bulk.cut", { count: cut }) : "",
							]
								.filter(Boolean)
								.join(" · ")}
						</Text>
					)}
				</View>
				<View surface="transparent" style={styles.popupField}>
					<Text variant="muted" style={styles.popupLabel}>
						{t("changeAmount.reasonLabel")}
					</Text>
					<Input
						value={bulkReason}
						onChangeText={setBulkReason}
						placeholder={t("changeAmount.reasonPlaceholder")}
						textarea={3}
						maxLength={500}
					/>
				</View>
				<View surface="transparent" style={styles.popupActions}>
					<Button
						variant="outline"
						size="sm"
						style={styles.bulkBtn}
						label={t("changeAmount.back")}
						onPress={() => setShowBulkAmount(false)}
					/>
					<Button
						size="sm"
						style={styles.bulkBtn}
						label={t("changeAmount.confirm")}
						disabled={bulkAmount <= 0}
						onPress={() => {
							setShowBulkAmount(false);
							setSelectedAmount(bulkAmount, bulkReason.trim() || undefined);
						}}
					/>
				</View>
			</ModalUI>

			{payingWorker && shift && (
				<PaySheet
					worker={payingWorker}
					amount={amount}
					onAmountChange={setAmount}
					addInfo={transferDescription(shift.jobTitle, shift.startTime)}
					isRecording={isRecording}
					error={sheetError}
					onConfirm={(reason) => handleRecordPayment(undefined, reason)}
					onSaveAmount={(reason) =>
						handleRecordPayment(ShiftPaymentStatusTypes.Unpaid, reason)
					}
					onClose={closePaySheet}
				/>
			)}
		</View>
	);
};

export default ShiftPaymentView;

const styles = StyleSheet.create({
	container: { flex: 1 },
	header: { gap: 14, paddingBottom: 16 },
	totalBox: { gap: 2 },
	totalLabel: {
		fontSize: 12,
		fontWeight: "600",
		textTransform: "uppercase",
		letterSpacing: 0.5,
	},
	total: { fontSize: 24, fontWeight: "800" },

	detailBtn: {
		flexDirection: "row",
		alignItems: "center",
		alignSelf: "flex-start",
		gap: 6,
		height: 34,
		paddingHorizontal: 12,
		borderRadius: 8,
		borderWidth: 1,
	},
	detailLabel: { fontSize: 12, fontWeight: "600" },
	payAllBtn: { height: 42, borderRadius: 12, gap: 8 },

	search: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		height: 38,
		paddingHorizontal: 12,
		borderRadius: 12,
		borderWidth: 1,
	},
	searchInput: { flex: 1, fontSize: 15, paddingVertical: 0 },

	card: {
		borderWidth: 1,
		borderRadius: 12,
		paddingHorizontal: 14,
		paddingTop: 12,
	},
	cardHead: { flexDirection: "row", alignItems: "center", gap: 12 },
	checkbox: {
		width: 20,
		height: 20,
		borderRadius: 6,
		borderWidth: 1.5,
		alignItems: "center",
		justifyContent: "center",
	},
	cardText: { flex: 1, gap: 2 },
	avatar: { width: 40, height: 40, borderRadius: 20 },
	name: { fontSize: 15, fontWeight: "600" },
	bank: { fontSize: 12, fontWeight: "500" },
	noAccountRow: { flexDirection: "row", alignItems: "center", gap: 5 },
	amount: { fontSize: 15, fontWeight: "700" },
	paidRow: { flexDirection: "row", alignItems: "center", gap: 4 },
	paidText: { fontSize: 13, fontWeight: "700" },
	cardActions: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		marginTop: 12,
		paddingVertical: 10,
		borderTopWidth: 1,
	},
	payAction: { flex: 1, height: 34, borderRadius: 8, gap: 6 },
	payLabel: { fontSize: 12, fontWeight: "700" },

	bulkBar: {
		position: "absolute",
		left: 0,
		right: 0,
		bottom: 0,
		paddingTop: 12,
		paddingHorizontal: 16,
		gap: 10,
		borderTopWidth: 1,
	},
	bulkInfo: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
	},
	bulkCount: { fontSize: 14, fontWeight: "700" },
	bulkClear: { fontSize: 13, fontWeight: "600" },
	bulkLinks: { flexDirection: "row", alignItems: "center", gap: 16 },
	bulkActions: { flexDirection: "row", gap: 10 },
	bulkBtn: { flex: 1 },

	popupTitle: { fontWeight: "700", marginBottom: 8 },
	popupBody: { fontSize: 14, lineHeight: 20, marginBottom: 12 },
	popupField: { gap: 6, marginBottom: 10 },
	popupLabel: {
		fontSize: 12,
		fontWeight: "600",
		textTransform: "uppercase",
		letterSpacing: 0.5,
	},
	popupHint: { fontSize: 13, fontWeight: "600" },
	popupActions: { flexDirection: "row", gap: 10, marginTop: 8 },

	centered: {
		alignItems: "center",
		justifyContent: "center",
		gap: 10,
		padding: 32,
	},
	emptyTitle: { fontWeight: "700", textAlign: "center" },
	emptyDescription: { fontSize: 14, lineHeight: 20, textAlign: "center" },
});
