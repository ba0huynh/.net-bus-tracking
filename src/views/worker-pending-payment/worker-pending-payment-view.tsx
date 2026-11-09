import { FlashList } from "@shopify/flash-list";
import { router } from "expo-router";
import { Info, Users, Wallet } from "lucide-react-native";
import { RefreshControl, StyleSheet, TouchableOpacity } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import DesktopBackBar from "@/components/desktop-back-bar";
import EmptyState from "@/components/screens/Empty";
import LoadingScreen from "@/components/screens/Loading";
import { Button } from "@/components/ui/button";
import Image from "@/components/ui/image";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import type { PendingPaymentShiftType } from "@/features/shift/types/pending-payment.type";
import { ShiftPaymentStatusTypes } from "@/features/shift-payment/shift-payment.type";
import {
	formatVnd,
	transferDescription,
} from "@/features/shift-payment/vietqr";
import { useTheme } from "@/hooks/contexts/theme.context";
import usePlatform from "@/hooks/platform.hook";
import useTranslate from "@/hooks/translate.hook";
import { formatShiftWhen } from "@/views/activities/activities-view";
import PaySheet from "@/views/shift-payment/components/pay-sheet";
import useWorkerPendingPaymentView from "./worker-pending-payment-view.hook";

/**
 * One worker's unpaid shifts, each with what they are owed for it. Tapping one
 * opens the pay sheet — the QR, the amount and the confirmation — for that
 * shift alone.
 */
export default function WorkerPendingPaymentView() {
	const {
		worker,
		isLoading,
		isRefreshing,
		hasFailed,
		reload,
		payingShift,
		amount,
		setAmount,
		isRecording,
		sheetError,
		openPaySheet,
		closePaySheet,
		recordPayment,
	} = useWorkerPendingPaymentView();
	const { t } = useTranslate("screens.employerPending.");
	const { colors } = useTheme();
	const { isIOS } = usePlatform();
	const insets = useSafeAreaInsets();
	// iOS gets the stack header; Android has none, so the title clears the
	// status bar itself.
	const headerPadding = 16 + (isIOS ? 0 : insets.top);

	if (isLoading) return <LoadingScreen />;

	if (hasFailed && !worker) {
		return (
			<>
				<DesktopBackBar />
				<View style={[styles.centered, { paddingTop: headerPadding }]}>
					<Wallet size={34} color={colors.textMuted} />
					<Text variant="muted" style={styles.centeredText}>
						{t("paymentLoadFailed")}
					</Text>
					<Button variant="outline" label={t("paymentRetry")} onPress={reload} />
				</View>
			</>
		);
	}

	const renderShift = ({ item }: { item: PendingPaymentShiftType }) => (
		<View
			surface="transparent"
			style={[styles.row, { borderColor: colors.border }]}
		>
			<View surface="transparent" style={styles.rowHead}>
				<View surface="transparent" style={styles.rowText}>
					<Text style={styles.rowTitle} numberOfLines={1}>
						{item.jobTitle || t("untitledJob")}
					</Text>
					<Text style={[styles.rowWhen, { color: colors.textMuted }]}>
						{formatShiftWhen(item, t)}
					</Text>
				</View>
				<Text style={styles.rowAmount}>{formatVnd(item.remainingAmount)}</Text>
			</View>

			{/* The shift itself, everyone else waiting on it, and paying this one —
          paying leads, since that is why the screen is open. */}
			<View
				surface="transparent"
				style={[styles.rowActions, { borderTopColor: colors.border }]}
			>
				<Button
					onPress={() => openPaySheet(item)}
					size="sm"
					style={[styles.payAction, { backgroundColor: colors.success }]}
					icon={<Wallet size={14} color={colors.background} />}
					label={t("payShift")}
					textStyle={[styles.payLabel, { color: colors.background }]}
				/>
				{/* Two short labels per row at most: three across cut every one of
            them to "Thanh toá…" on a 390-wide phone. */}
				<View surface="transparent" style={styles.secondaryActions}>
					<TouchableOpacity
						onPress={() => router.push(`/employer/shifts/${item.shiftId}`)}
						activeOpacity={0.7}
						accessibilityRole="button"
						style={[styles.secondaryAction, { borderColor: colors.border }]}
					>
						<Info size={14} color={colors.textMuted} />
						<Text
							style={[styles.secondaryLabel, { color: colors.textMuted }]}
							numberOfLines={1}
						>
							{t("shiftDetail")}
						</Text>
					</TouchableOpacity>
					<TouchableOpacity
						onPress={() =>
							router.push(`/employer/shifts/${item.shiftId}/payments`)
						}
						activeOpacity={0.7}
						accessibilityRole="button"
						style={[styles.secondaryAction, { borderColor: colors.border }]}
					>
						<Users size={14} color={colors.textMuted} />
						<Text
							style={[styles.secondaryLabel, { color: colors.textMuted }]}
							numberOfLines={1}
						>
							{t("shiftPayments")}
						</Text>
					</TouchableOpacity>
				</View>
			</View>
		</View>
	);

	return (
		<View style={styles.container}>
			<DesktopBackBar />
			<FlashList
				data={worker?.shifts ?? []}
				renderItem={renderShift}
				keyExtractor={(item) => item.shiftId}
				contentContainerStyle={{
					paddingHorizontal: 16,
					paddingTop: headerPadding,
					paddingBottom: 16 + insets.bottom,
				}}
				ItemSeparatorComponent={() => (
					<View surface="transparent" style={{ height: 10 }} />
				)}
				refreshControl={
					<RefreshControl
						refreshing={isRefreshing}
						onRefresh={reload}
						tintColor={colors.primary}
						colors={[colors.primary]}
					/>
				}
				ListHeaderComponent={
					worker ? (
						<View surface="transparent" style={styles.header}>
							<View surface="transparent" style={styles.identity}>
								<Image source={worker.user.image} style={styles.avatar} />
								<View surface="transparent" style={styles.rowText}>
									<Text variant="subheading" numberOfLines={1}>
										{worker.user.name}
									</Text>
									<Text style={[styles.rowWhen, { color: colors.textMuted }]}>
										@{worker.user.username}
									</Text>
								</View>
							</View>
							<View surface="transparent" style={styles.totalBox}>
								<Text style={[styles.rowWhen, { color: colors.textMuted }]}>
									{t("paymentTotalFor", { count: worker.shifts.length })}
								</Text>
								<Text style={[styles.total, { color: colors.warning }]}>
									{formatVnd(worker.totals.remainingAmount)}
								</Text>
							</View>
						</View>
					) : null
				}
				// Everything paid (or the worker has nothing owed): the server leaves
				// them out entirely, so there is no header to show either.
				ListEmptyComponent={
					<EmptyState
						title={t("emptyWorkerPaymentTitle")}
						description={t("emptyWorkerPaymentDescription")}
					/>
				}
			/>

			{/* The QR, the amount and the confirmation — the same sheet the shift's
          own pay-out screen uses, so paying works the same in both places. */}
			{!!payingShift && !!worker && (
				<PaySheet
					worker={{
						user: {
							id: worker.user.id,
							name: worker.user.name,
							username: worker.user.username,
							image: worker.user.image ?? "",
						},
						status: payingShift.paymentStatus,
						payment: {
							defaultAmount: payingShift.owedAmount,
							transferredAmount: 0,
							remainingAmount: payingShift.remainingAmount,
							paymentStatus: ShiftPaymentStatusTypes.Unpaid,
						},
						bankAccount: worker.bankAccount ?? null,
					}}
					amount={amount}
					onAmountChange={setAmount}
					addInfo={transferDescription(
						payingShift.jobTitle,
						payingShift.startTime,
					)}
					isRecording={isRecording}
					error={sheetError}
					onConfirm={(reason) => recordPayment(undefined, reason)}
					onSaveAmount={(reason) =>
						recordPayment(ShiftPaymentStatusTypes.Unpaid, reason)
					}
					onClose={closePaySheet}
				/>
			)}
		</View>
	);
}

const styles = StyleSheet.create({
	container: { flex: 1 },
	centered: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		gap: 12,
		paddingHorizontal: 24,
	},
	centeredText: { textAlign: "center" },
	header: { gap: 14, paddingBottom: 16 },
	identity: { flexDirection: "row", alignItems: "center", gap: 12 },
	avatar: { width: 48, height: 48, borderRadius: 24 },
	totalBox: { gap: 2 },
	total: { fontSize: 24, fontWeight: "800" },
	row: {
		borderWidth: 1,
		borderRadius: 12,
		paddingHorizontal: 14,
		paddingTop: 12,
	},
	rowHead: { flexDirection: "row", alignItems: "center", gap: 10 },
	rowActions: {
		gap: 8,
		marginTop: 12,
		paddingVertical: 10,
		borderTopWidth: 1,
	},
	secondaryActions: { flexDirection: "row", gap: 8 },
	secondaryAction: {
		flex: 1,
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 6,
		height: 34,
		borderRadius: 8,
		borderWidth: 1,
		paddingHorizontal: 8,
	},
	secondaryLabel: { fontSize: 12, fontWeight: "600" },
	payAction: { height: 40, borderRadius: 8, gap: 6 },
	payLabel: { fontSize: 14, fontWeight: "700" },
	rowText: { flex: 1, gap: 2 },
	rowTitle: { fontSize: 15, fontWeight: "600" },
	rowSubtitle: { fontSize: 13 },
	rowWhen: { fontSize: 12, fontWeight: "500" },
	rowAmount: { fontSize: 15, fontWeight: "700" },
});
