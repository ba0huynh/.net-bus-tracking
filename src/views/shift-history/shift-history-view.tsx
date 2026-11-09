import { FlashList } from "@shopify/flash-list";
import { Ban, CheckCircle2, Clock, History, X } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import {
	ActivityIndicator,
	Platform,
	RefreshControl,
	StyleSheet,
	TouchableOpacity,
	useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import DesktopBackBar from "@/components/desktop-back-bar";
import MascotLoading from "@/components/mascot/mascot-loading";
import { ConfirmModal } from "@/components/modals/Confirm";
import EmptyState from "@/components/screens/Empty";
import { Button } from "@/components/ui/button";
import DateTimePicker from "@/components/ui/DateTimePicker";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import {
	type HistoryPaymentFilter,
	HistoryPaymentFilters,
} from "@/features/shift-history/shift-history.type";
import { ShiftPaymentStatusTypes } from "@/features/shift-payment/shift-payment.type";
import { formatVnd } from "@/features/shift-payment/vietqr";
import { useTheme } from "@/hooks/contexts/theme.context";
import usePlatform from "@/hooks/platform.hook";
import useTranslate from "@/hooks/translate.hook";
import { formatDate } from "@/services/date.service";
import useShiftHistoryView, {
	type HistoryRow,
} from "./shift-history-view.hook";

/** Intl writes Vietnamese weekdays in lower case ("thứ năm, 1/10"). */
const capitalize = (text: string) =>
	text.charAt(0).toUpperCase() + text.slice(1);

const FILTERS: HistoryPaymentFilter[] = [
	HistoryPaymentFilters.All,
	HistoryPaymentFilters.Unpaid,
	HistoryPaymentFilters.Paid,
];

/**
 * The worker's finished shifts and what each paid. A shift still shown as
 * unpaid can be confirmed by the worker themselves — for cash, or a transfer
 * the employer forgot to mark — which settles it for the employer too.
 */
export default function ShiftHistoryView() {
	const {
		rows,
		from,
		to,
		setFrom,
		setTo,
		clearDates,
		paymentFilter,
		setPaymentFilter,
		isLoading,
		isRefreshing,
		isLoadingMore,
		hasFailed,
		refresh,
		loadMore,
		confirming,
		setConfirming,
		isConfirming,
		confirmPaid,
	} = useShiftHistoryView();
	const { t, currentLanguage } = useTranslate("view:shiftHistory.");
	const { t: tRoot } = useTranslation();
	const locale = currentLanguage === "en" ? "en" : "vi";
	const { colors } = useTheme();
	const { isIOS } = usePlatform();
	const insets = useSafeAreaInsets();
	// Desktop web: a centered reading column instead of edge-to-edge rows.
	const { width: windowWidth } = useWindowDimensions();
	const isWide = Platform.OS === "web" && windowWidth >= 900;
	// iOS gets the stack header; Android has none, so the title clears the
	// status bar itself.
	const headerPadding = 16 + (isIOS ? 0 : insets.top);
	const today = new Date();

	const filters = (
		<View surface="transparent" style={styles.filters}>
			<View surface="transparent" style={styles.titleRow}>
				<History size={20} color={colors.text} />
				<Text variant="subheading" style={styles.title}>
					{t("title")}
				</Text>
			</View>

			{/* Date range: both ends optional, whole days. */}
			<View
				surface="transparent"
				style={[styles.dateRow, isWide && styles.dateRowWide]}
			>
				<View surface="transparent" style={styles.dateField}>
					<Text style={[styles.fieldLabel, { color: colors.textMuted }]}>
						{t("from")}
					</Text>
					<DateTimePicker
						mode="date"
						value={from}
						onChange={setFrom}
						minimumDate={null}
						maximumDate={to ?? today}
						placeholder={t("anyDate")}
					/>
				</View>
				<View surface="transparent" style={styles.dateField}>
					<Text style={[styles.fieldLabel, { color: colors.textMuted }]}>
						{t("to")}
					</Text>
					<DateTimePicker
						mode="date"
						value={to}
						onChange={setTo}
						minimumDate={from}
						maximumDate={today}
						placeholder={t("anyDate")}
					/>
				</View>
				{(from || to) && (
					<TouchableOpacity
						onPress={clearDates}
						accessibilityRole="button"
						accessibilityLabel={t("clearDates")}
						style={[styles.clearDates, { borderColor: colors.border }]}
					>
						<X size={16} color={colors.textMuted} />
					</TouchableOpacity>
				)}
			</View>

			{/* Payment status */}
			<View surface="transparent" style={styles.chips}>
				{FILTERS.map((filter) => {
					const active = filter === paymentFilter;
					return (
						<TouchableOpacity
							key={filter}
							onPress={() => setPaymentFilter(filter)}
							activeOpacity={0.7}
							accessibilityRole="button"
							accessibilityState={{ selected: active }}
							style={[
								styles.chip,
								{ borderColor: active ? colors.primary : colors.border },
								active && { backgroundColor: colors.primarySubtle },
							]}
						>
							<Text
								style={[
									styles.chipLabel,
									{ color: active ? colors.primary : colors.textMuted },
								]}
							>
								{t(`filters.${filter}`)}
							</Text>
						</TouchableOpacity>
					);
				})}
			</View>
		</View>
	);

	/**
	 * "Hôm nay", "Hôm qua", or the weekday and date — the same heading the
	 * worker's upcoming shifts use. The year only when it is not this one.
	 */
	const dayLabel = (date: Date) => {
		const diff = Math.round(
			(date.getTime() - new Date(today).setHours(0, 0, 0, 0)) / 86_400_000,
		);
		const full = capitalize(
			formatDate({
				date,
				locale,
				formatOptions: {
					weekday: "long",
					day: "numeric",
					month: "numeric",
					...(date.getFullYear() !== today.getFullYear() && {
						year: "numeric",
					}),
				},
			}),
		);
		if (diff === 0)
			return { title: t("translation:screens.shiftList.today"), sub: full };
		if (diff === -1)
			return { title: t("translation:screens.shiftList.yesterday"), sub: full };
		return { title: full, sub: null };
	};

	const renderRow = ({ item: row }: { item: HistoryRow }) => {
		if (row.kind === "day") {
			const { title, sub } = dayLabel(row.date);
			return (
				<View surface="transparent" style={styles.dayHeader}>
					<Text style={[styles.dayTitle, { color: colors.text }]}>{title}</Text>
					{sub && (
						<Text variant="muted" style={styles.daySub}>
							{sub}
						</Text>
					)}
					<Text variant="muted" style={styles.dayCount}>
						{t("translation:screens.shiftList.shiftCount", {
							count: row.count,
						})}
					</Text>
				</View>
			);
		}
		const item = row.shift;
		const paid = item.paymentStatus === ShiftPaymentStatusTypes.Paid;
		// Called off by the employer: shown for the record, with nothing to pay.
		const cancelled = item.shiftStatus === "cancelled";
		const badgeConfig = cancelled
			? {
					label: t("status.cancelled") || "Đã huỷ",
					color: colors.danger,
					bg: colors.danger + "18",
					border: colors.danger + "35",
					Icon: Ban,
				}
			: paid
				? {
						label: t("status.paid") || "Đã thanh toán",
						color: colors.success,
						bg: colors.success + "18",
						border: colors.success + "35",
						Icon: CheckCircle2,
					}
				: {
						label: t("status.unpaid") || "Chưa thanh toán",
						color: colors.warning,
						bg: colors.warning + "18",
						border: colors.warning + "35",
						Icon: Clock,
					};
		const BadgeIcon = badgeConfig.Icon;

		return (
			<View
				surface="transparent"
				style={[styles.row, { borderColor: colors.border }]}
			>
				<View surface="transparent" style={styles.rowHead}>
					<View surface="transparent" style={styles.rowText}>
						<Text style={styles.rowTitle} numberOfLines={1}>
							{item.jobTitle || t("untitledJob")}
						</Text>
						{!!item.employerName && (
							<Text
								style={[styles.rowMeta, { color: colors.textMuted }]}
								numberOfLines={1}
							>
								{item.employerName}
							</Text>
						)}
						{/* The hours only: the day is the heading above. */}
						<Text style={[styles.rowMeta, { color: colors.textMuted }]}>
							{formatDate({ date: new Date(item.startTime), template: "time" })}
							{" – "}
							{formatDate({ date: new Date(item.endTime), template: "time" })}
						</Text>
					</View>
					<View surface="transparent" style={styles.rowRight}>
						<Text
							style={[
								styles.rowAmount,
								cancelled && {
									color: colors.textMuted,
									textDecorationLine: "line-through",
								},
								paid && { color: colors.success },
							]}
						>
							{formatVnd(item.owed)}
						</Text>
						<View
							surface="transparent"
							style={[
								styles.badge,
								{
									backgroundColor: badgeConfig.bg,
									borderColor: badgeConfig.border,
								},
							]}
						>
							<BadgeIcon size={11} color={badgeConfig.color} />
							<Text style={[styles.badgeLabel, { color: badgeConfig.color }]}>
								{badgeConfig.label}
							</Text>
						</View>
					</View>
				</View>

				{!paid && !cancelled && (
					<View
						surface="transparent"
						style={[styles.rowActions, { borderTopColor: colors.border }]}
					>
						<Text style={[styles.hint, { color: colors.textMuted }]}>
							{t("confirmHint")}
						</Text>
						<Button
							size="sm"
							onPress={() => setConfirming(item)}
							icon={<CheckCircle2 size={14} color={colors.background} />}
							label={t("confirmButton")}
							style={[
								styles.confirmAction,
								{ backgroundColor: colors.success },
							]}
							textStyle={[styles.confirmLabel, { color: colors.background }]}
						/>
					</View>
				)}
			</View>
		);
	};

	return (
		<View style={styles.container}>
			<DesktopBackBar maxWidth={880} />
			<View surface="transparent" style={styles.wideWrap}>
				<FlashList
					showsVerticalScrollIndicator={!isWide}
					data={isLoading ? [] : rows}
					renderItem={renderRow}
					keyExtractor={(row) => row.key}
					// Headings and shifts are different heights; recycled apart.
					getItemType={(row) => row.kind}
					contentContainerStyle={{
						paddingHorizontal: 16,
						paddingTop: headerPadding,
						paddingBottom: 16 + insets.bottom,
					}}
					ItemSeparatorComponent={() => (
						<View surface="transparent" style={{ height: 10 }} />
					)}
					ListHeaderComponent={filters}
					onEndReached={loadMore}
					onEndReachedThreshold={0.4}
					refreshControl={
						<RefreshControl
							refreshing={isRefreshing}
							onRefresh={refresh}
							tintColor={colors.primary}
							colors={[colors.primary]}
						/>
					}
					ListEmptyComponent={
						isLoading ? (
							<MascotLoading
								title={tRoot("screens.mascotLoading.history")}
								style={styles.loading}
							/>
						) : hasFailed ? (
							<View surface="transparent" style={styles.failed}>
								<Text variant="muted" style={styles.centeredText}>
									{t("loadFailed")}
								</Text>
								<Button
									variant="outline"
									label={t("retry")}
									onPress={refresh}
								/>
							</View>
						) : (
							<EmptyState
								title={t("emptyTitle")}
								description={t("emptyDescription")}
							/>
						)
					}
					ListFooterComponent={
						isLoadingMore ? (
							<ActivityIndicator style={styles.more} color={colors.primary} />
						) : null
					}
				/>
			</View>

			<ConfirmModal
				visible={!!confirming}
				title={t("confirmTitle")}
				description={
					confirming
						? t("confirmDescription", {
								amount: formatVnd(confirming.owed),
								job: confirming.jobTitle || t("untitledJob"),
							})
						: ""
				}
				confirmLabel={isConfirming ? t("confirming") : t("confirmButton")}
				onConfirm={() => {
					if (!isConfirming) confirmPaid();
				}}
				onCancel={() => {
					if (!isConfirming) setConfirming(null);
				}}
			/>
		</View>
	);
}

const styles = StyleSheet.create({
	container: { flex: 1 },
	wideWrap: { flex: 1, width: "100%", maxWidth: 880, alignSelf: "center" },
	dateRowWide: { maxWidth: 560 },
	filters: { gap: 12, paddingBottom: 16 },
	titleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
	title: { fontSize: 17 },
	dateRow: { flexDirection: "row", alignItems: "flex-end", gap: 8 },
	dateField: { flex: 1, gap: 4 },
	fieldLabel: { fontSize: 12, fontWeight: "600" },
	clearDates: {
		width: 40,
		height: 40,
		borderRadius: 10,
		borderWidth: 1,
		alignItems: "center",
		justifyContent: "center",
	},
	chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
	chip: {
		paddingHorizontal: 14,
		paddingVertical: 7,
		borderRadius: 999,
		borderWidth: 1,
	},
	chipLabel: { fontSize: 13, fontWeight: "600" },
	dayHeader: {
		flexDirection: "row",
		alignItems: "baseline",
		gap: 8,
		marginTop: 8,
	},
	dayTitle: { fontSize: 16, fontWeight: "800" },
	daySub: { fontSize: 13, flexShrink: 1 },
	dayCount: { fontSize: 12, marginLeft: "auto" },
	row: {
		borderWidth: 1,
		borderRadius: 12,
		paddingHorizontal: 14,
		paddingVertical: 12,
	},
	rowHead: { flexDirection: "row", alignItems: "flex-start", gap: 10 },
	rowText: { flex: 1, gap: 2 },
	rowTitle: { fontSize: 15, fontWeight: "600" },
	rowSubtitle: { fontSize: 13 },
	rowMeta: { fontSize: 12, fontWeight: "500" },
	rowRight: { alignItems: "flex-end", gap: 6 },
	rowAmount: { fontSize: 15, fontWeight: "700" },
	badge: {
		flexDirection: "row",
		alignItems: "center",
		gap: 4,
		paddingHorizontal: 8,
		paddingVertical: 3.5,
		borderRadius: 999,
		borderWidth: 1,
	},
	badgeLabel: { fontSize: 11, fontWeight: "700" },
	rowActions: {
		flexDirection: "row",
		alignItems: "center",
		gap: 10,
		marginTop: 12,
		paddingTop: 10,
		borderTopWidth: 1,
	},
	hint: { flex: 1, fontSize: 12 },
	confirmAction: { height: 34, borderRadius: 8, gap: 6, paddingHorizontal: 12 },
	confirmLabel: { fontSize: 12, fontWeight: "700" },
	loading: { paddingTop: 32 },
	failed: { alignItems: "center", gap: 12, paddingVertical: 32 },
	centeredText: { textAlign: "center" },
	more: { paddingVertical: 16 },
});
