import { router } from "expo-router";
import {
	CalendarDays,
	CalendarSearch,
	CalendarX2,
	ChevronRight,
	CircleAlert,
	History,
	X,
} from "lucide-react-native";
import { useTranslation } from "react-i18next";
import {
	RefreshControl,
	ScrollView,
	StyleSheet,
	TouchableOpacity,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { formatCurrency } from "@/common/format/number.format";
import MonthViewCalendar from "@/components/MonthViewCalendar";
import MascotLoading from "@/components/mascot/mascot-loading";
import ShiftCard from "@/components/ShiftCard";
import LoginPromptScreen from "@/components/screens/LoginPrompt";
import ModalUI from "@/components/ui/modal";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { useTheme } from "@/hooks/contexts/theme.context";
import { useResponsive } from "@/hooks/responsive.hook";
import type { Language } from "@/i18n";
import { formatDate } from "@/services/date.service";
import useMyShiftView from "./my-shift-view.hook";

/**
 * Capitalises the first letter only. Intl writes Vietnamese weekdays in lower
 * case ("thứ năm, 1/10"), and CSS capitalize would turn "Ngày mai" into
 * "Ngày Mai".
 */
const capitalize = (text: string) =>
	text.charAt(0).toUpperCase() + text.slice(1);

export default function MyShiftView() {
	const {
		state: { auth },
	} = useAuth();
	const { colors } = useTheme();
	const { t, i18n } = useTranslation();
	const locale = (i18n.language === "en" ? "en" : "vi") as Language;
	const insets = useSafeAreaInsets();
	const { isWide } = useResponsive();
	const {
		filterChips,
		groups,
		needsAction,
		isLoading,
		isRefreshing,
		handleRefresh,
		handleDateSelect,
		clearDateFilter,
		selectedDate,
		setActiveTab,
		showCalendarModal,
		setShowCalendarModal,
		activeTab,
	} = useMyShiftView();

	// A guest has no schedule: show only the sign-in prompt, not the empty
	// calendar chrome around it.
	if (!auth) return <LoginPromptScreen />;

	/** "Hôm nay", "Ngày mai", or the weekday and date. */
	const dayLabel = (date: Date) => {
		const today = new Date();
		const diff = Math.round(
			(new Date(date).setHours(0, 0, 0, 0) -
				new Date(today).setHours(0, 0, 0, 0)) /
				86_400_000,
		);
		const full = formatDate({
			date,
			locale,
			formatOptions: { weekday: "long", day: "numeric", month: "numeric" },
		});
		if (diff === 0)
			return { title: t("screens.shiftList.today"), sub: capitalize(full) };
		if (diff === 1)
			return { title: t("screens.shiftList.tomorrow"), sub: capitalize(full) };
		if (diff === -1)
			return { title: t("screens.shiftList.yesterday"), sub: capitalize(full) };
		return { title: capitalize(full), sub: null };
	};

	const emptyState = () => (
		<View
			surface="surface"
			style={[styles.emptyState, { borderColor: colors.border }]}
		>
			<View
				surface="transparent"
				style={[
					styles.emptyStateIcon,
					{ backgroundColor: colors.primarySubtle },
				]}
			>
				<CalendarX2 size={22} color={colors.primary} />
			</View>
			<Text variant="muted" style={styles.emptyStateText}>
				{t("screens.shiftList.noShifts")}
			</Text>
		</View>
	);

	return (
		<View style={styles.container}>
			<View
				surface="transparent"
				style={isWide ? styles.wideRow : styles.container}
			>
				<View surface="transparent" style={styles.container}>
					{/* Header: title and the two tools */}
					<View
						surface="transparent"
						style={[styles.header, { paddingTop: insets.top + 12 }]}
					>
						<View surface="transparent" style={styles.headerText}>
							<Text style={[styles.title, { color: colors.text }]}>
								{t("screens.shiftList.scheduleTitle")}
							</Text>
						</View>
						<View surface="transparent" style={styles.headerActions}>
							{/* Finished shifts and what they paid — only for a signed-in
                        worker, since the list is theirs. */}
							{!!auth && (
								<TouchableOpacity
									style={[styles.iconButton, { borderColor: colors.border }]}
									onPress={() => router.push("/shift-history")}
									activeOpacity={0.7}
									accessibilityRole="button"
									accessibilityLabel={t("view:shiftHistory.title")}
								>
									<History size={20} color={colors.textMuted} />
								</TouchableOpacity>
							)}
							<TouchableOpacity
								style={[styles.iconButton, { borderColor: colors.border }]}
								onPress={() => setShowCalendarModal(true)}
								activeOpacity={0.7}
								accessibilityRole="button"
								accessibilityLabel={t("screens.shiftList.pickDate")}
							>
								<CalendarSearch size={20} color={colors.textMuted} />
							</TouchableOpacity>
						</View>
					</View>

					<ScrollView
						style={styles.scroll}
						contentContainerStyle={[
							styles.scrollContent,
							{ paddingBottom: insets.bottom + 24 },
						]}
						// Without this the pull gesture never fires on iOS once the
						// content is shorter than the screen — which is every time the
						// list is empty, the one state you most want to retry.
						alwaysBounceVertical
						refreshControl={
							<RefreshControl
								refreshing={isRefreshing}
								onRefresh={handleRefresh}
								// Tinted as everywhere else in the app: the default
								// spinner all but disappears against the dark theme.
								tintColor={colors.primary}
								colors={[colors.primary]}
							/>
						}
					>
						{/* The day picked from the month view: tap to clear it */}
						{selectedDate && (
							<TouchableOpacity
								onPress={clearDateFilter}
								activeOpacity={0.7}
								style={[
									styles.dateChip,
									{ backgroundColor: colors.primarySubtle },
								]}
								accessibilityRole="button"
								accessibilityLabel={t("screens.shiftList.clearDate")}
							>
								<CalendarDays size={14} color={colors.primary} />
								<Text style={[styles.dateChipText, { color: colors.primary }]}>
									{capitalize(
										formatDate({
											date: selectedDate,
											locale,
											formatOptions: {
												weekday: "long",
												day: "numeric",
												month: "numeric",
											},
										}),
									)}
								</Text>
								<X size={14} color={colors.primary} />
							</TouchableOpacity>
						)}

						{/* Waiting on the worker: said once, up top, with a way to it */}
						{!!auth &&
							needsAction.count > 0 &&
							activeTab !== needsAction.target && (
								<TouchableOpacity
									onPress={() => setActiveTab(needsAction.target)}
									activeOpacity={0.8}
									style={[
										styles.callout,
										{
											backgroundColor: colors.warning + "1A",
											borderColor: colors.warning + "55",
										},
									]}
									accessibilityRole="button"
								>
									<CircleAlert size={18} color={colors.warning} />
									<View surface="transparent" style={styles.calloutText}>
										<Text style={[styles.calloutTitle, { color: colors.text }]}>
											{t("screens.shiftList.needsAction", {
												count: needsAction.count,
											})}
										</Text>
										<Text variant="muted" style={styles.calloutSub}>
											{t("screens.shiftList.needsActionHint")}
										</Text>
									</View>
									<ChevronRight size={18} color={colors.textMuted} />
								</TouchableOpacity>
							)}

						{/* Status filters: scroll sideways rather than cut off */}
						<ScrollView
							horizontal
							showsHorizontalScrollIndicator={false}
							contentContainerStyle={styles.chips}
							style={styles.chipsScroll}
						>
							{filterChips.map((chip) => {
								const active = activeTab === chip.value;
								return (
									<TouchableOpacity
										key={chip.value}
										onPress={() => setActiveTab(chip.value)}
										activeOpacity={0.7}
										accessibilityRole="button"
										accessibilityState={{ selected: active }}
										style={[
											styles.chip,
											active
												? {
														backgroundColor: colors.text,
														borderColor: colors.text,
													}
												: { borderColor: colors.border },
										]}
									>
										<Text
											style={[
												styles.chipText,
												{ color: active ? colors.background : colors.text },
											]}
										>
											{chip.title}
										</Text>
										{chip.count > 0 && (
											<Text
												style={[
													styles.chipCount,
													{
														color: active
															? colors.background
															: colors.textMuted,
													},
												]}
											>
												{chip.count}
											</Text>
										)}
										{chip.showBadge && (
											<View
												surface="transparent"
												style={[
													styles.badge,
													{ backgroundColor: colors.danger },
												]}
											/>
										)}
									</TouchableOpacity>
								);
							})}
						</ScrollView>

						{isLoading ? (
							<MascotLoading
								title={t("screens.mascotLoading.calendar")}
								style={styles.mascot}
							/>
						) : groups.length === 0 ? (
							emptyState()
						) : (
							groups.map((group) => {
								const { title, sub } = dayLabel(group.date);
								return (
									<View
										surface="transparent"
										key={group.key}
										style={styles.group}
									>
										<View surface="transparent" style={styles.groupHeader}>
											<Text style={[styles.groupTitle, { color: colors.text }]}>
												{title}
											</Text>
											{sub && (
												<Text variant="muted" style={styles.groupSub}>
													{sub}
												</Text>
											)}
											<Text variant="muted" style={styles.groupCount}>
												{t("screens.shiftList.shiftCount", {
													count: group.shifts.length,
												})}
											</Text>
										</View>
										<View surface="transparent" style={styles.group}>
											{group.shifts.map((shift) => (
												<ShiftCard
													key={shift.id}
													shift={shift}
													formatCurrency={formatCurrency}
												/>
											))}
										</View>
									</View>
								);
							})
						)}
					</ScrollView>
				</View>
			</View>

			{/* Any day of any month */}
			<ModalUI
				visible={showCalendarModal}
				onVisibleChange={() => setShowCalendarModal(false)}
			>
				<View surface="transparent" style={styles.modalContent}>
					<View surface="transparent" style={styles.modalHeader}>
						<View surface="transparent" style={styles.modalTitle}>
							<CalendarDays size={18} color={colors.text} />
							<Text variant="subheading" style={styles.modalTitleText}>
								{t("screens.shiftList.pickDate")}
							</Text>
						</View>
						<TouchableOpacity
							onPress={() => setShowCalendarModal(false)}
							activeOpacity={0.7}
						>
							<Text style={[styles.modalClose, { color: colors.primary }]}>
								{t("common.close")}
							</Text>
						</TouchableOpacity>
					</View>
					<MonthViewCalendar onDateSelect={handleDateSelect} />
				</View>
			</ModalUI>
		</View>
	);
}

const styles = StyleSheet.create({
	container: { flex: 1 },
	wideRow: { flex: 1, width: "100%", maxWidth: 900, alignSelf: "center" },
	header: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		paddingHorizontal: 16,
		paddingBottom: 12,
	},
	headerText: { flex: 1, gap: 2 },
	title: { fontSize: 24, fontWeight: "800", letterSpacing: -0.3 },
	headerActions: { flexDirection: "row", alignItems: "center", gap: 8 },
	iconButton: {
		width: 40,
		height: 40,
		borderRadius: 12,
		borderWidth: 1,
		alignItems: "center",
		justifyContent: "center",
	},
	scroll: { flex: 1 },
	mascot: { paddingTop: 32 },
	scrollContent: {
		paddingHorizontal: 16,
		gap: 14,
		// flexGrow, not flex: the content has to be allowed to fill the
		// viewport before a flex:1 child can centre itself in it — without it
		// LoadingScreen collapsed to no height and the spinner never showed.
		flexGrow: 1,
	},
	dateChip: {
		flexDirection: "row",
		alignItems: "center",
		alignSelf: "flex-start",
		gap: 6,
		paddingHorizontal: 12,
		paddingVertical: 6,
		borderRadius: 999,
	},
	dateChipText: { fontSize: 13, fontWeight: "600" },
	callout: {
		flexDirection: "row",
		alignItems: "center",
		gap: 10,
		padding: 12,
		borderRadius: 14,
		borderWidth: 1,
	},
	calloutText: { flex: 1, gap: 2 },
	calloutTitle: { fontSize: 14, fontWeight: "700" },
	calloutSub: { fontSize: 12 },
	chipsScroll: { marginHorizontal: -16, flexGrow: 0 },
	chips: { paddingHorizontal: 16, gap: 8 },
	chip: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
		paddingHorizontal: 14,
		height: 34,
		borderRadius: 999,
		borderWidth: 1,
	},
	chipText: { fontSize: 13, fontWeight: "600" },
	chipCount: { fontSize: 12, fontWeight: "700" },
	badge: { width: 7, height: 7, borderRadius: 4 },
	group: { gap: 10 },
	groupHeader: {
		flexDirection: "row",
		alignItems: "baseline",
		gap: 8,
		marginTop: 4,
	},
	groupTitle: { fontSize: 16, fontWeight: "800" },
	groupSub: { fontSize: 13, flexShrink: 1 },
	groupCount: { fontSize: 12, marginLeft: "auto" },
	emptyState: {
		borderRadius: 16,
		borderWidth: 1,
		padding: 32,
		alignItems: "center",
		gap: 16,
	},
	emptyStateIcon: {
		width: 48,
		height: 48,
		borderRadius: 24,
		alignItems: "center",
		justifyContent: "center",
	},
	emptyStateText: { textAlign: "center" },
	modalContent: { padding: 16, gap: 16 },
	modalHeader: {
		flexDirection: "row",
		justifyContent: "space-between",
		alignItems: "center",
		gap: 12,
	},
	modalTitle: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		flexShrink: 1,
	},
	modalTitleText: { fontSize: 17 },
	modalClose: { fontSize: 15, fontWeight: "600" },
});
