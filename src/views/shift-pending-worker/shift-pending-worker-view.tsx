import { FlashList } from "@shopify/flash-list";
import { router } from "expo-router";
import {
	AlertCircle,
	ArrowLeftRight,
	Check,
	ChevronLeft,
	LogOut,
	X } from "lucide-react-native";
import {
	Pressable,
	RefreshControl,
	ScrollView,
	StyleSheet,
	TouchableOpacity,
	useWindowDimensions } from "react-native";
import useResponsive from "@/hooks/responsive.hook";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import EmptyState from "@/components/screens/Empty";
import LoadingScreen from "@/components/screens/Loading";
import { type TabConfig, TopTab } from "@/components/top-tab";
import { Button } from "@/components/ui/button";
import Image from "@/components/ui/image";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { DAY_KEYS } from "@/constants/date";
import type { ShiftRosterWorkerType } from "@/features/shift/types/shift-worker-list.type";
import { useTheme } from "@/hooks/contexts/theme.context";
import usePlatform from "@/hooks/platform.hook";
import { goBackOrHome } from "@/hooks/useDefaultScreenOptions";
import useTranslate from "@/hooks/translate.hook";
import { formatDate, toDate } from "@/services/date.service";
import SlotAssignmentModal from "../shift-detail-employer/components/slot-assignment-modal";
import useShiftPendingWorkerView, {
	type ShiftPendingTab,
	ShiftPendingTabs } from "./shift-pending-worker-view.hook";

export default function ShiftPendingWorkerView() {
	const {
		shiftDetail,
		workers,
		shiftPendingCount,
		jobPendingCount,
		isShiftEmpty,
		isLoading,
		hasFailed,
		isRefreshing,
		handleRefresh,
		activeTab,
		handleChangeTab,
		selectedIds,
		toggleSelect,
		isAllSelected,
		toggleSelectAll,
		isProcessing,
		handleApprove,
		handleReject,
		handleBulkApprove,
		handleBulkReject,
		slotWorkers,
		handleCloseSlotPicker,
		openWorker } = useShiftPendingWorkerView();
	const { t } = useTranslate("view:shiftPendingWorker.");
	const { colors } = useTheme();
	const { isIOS } = usePlatform();
	const insets = useSafeAreaInsets();
	const { isDesktop } = useResponsive();

	if (isLoading) return <LoadingScreen />;
	if (hasFailed) return <RosterUnavailable />;

	const contentPadding = {
		paddingTop: 16,
		paddingBottom: 16 + insets.bottom };

	const renderItem = ({ item }: { item: ShiftRosterWorkerType }) => {
		const isSelected = selectedIds.has(item.id);
		const busy = isProcessing(item.id);
		return (
			<View
				surface="background"
				style={[
					styles.row,
					{
						borderColor: isSelected ? colors.primary : colors.border,
						backgroundColor: isSelected ? colors.primarySubtle : undefined },
				]}
			>
				<TouchableOpacity
					onPress={() => toggleSelect(item.id)}
					hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
					accessibilityRole="checkbox"
					accessibilityState={{ checked: isSelected }}
				>
					<Checkbox checked={isSelected} />
				</TouchableOpacity>

				{/* The whole identity opens the dossier — deciding usually means
            looking them up first. */}
				<TouchableOpacity
					onPress={() => openWorker(item)}
					activeOpacity={0.7}
					accessibilityRole="button"
					accessibilityLabel={item.name}
					style={styles.identity}
				>
					<Image source={item.image} style={styles.avatar} />
					<View surface="transparent" style={styles.identityText}>
						<Text style={styles.name} numberOfLines={1}>
							{item.name}
						</Text>
						<Text variant="caption" numberOfLines={1}>
							@{item.username}
						</Text>
					</View>
				</TouchableOpacity>

				<View surface="transparent" style={styles.actions}>
					<Button
						onPress={() => handleReject(item)}
						variant="outline"
						size="icon"
						loading={busy}
						accessibilityLabel={t("reject")}
						style={[styles.actionBtn, { borderColor: colors.danger }]}
						icon={<X size={16} color={colors.danger} />}
					/>
					<Button
						onPress={() => handleApprove(item)}
						size="icon"
						loading={busy}
						accessibilityLabel={t("approve")}
						style={[styles.actionBtn, { backgroundColor: colors.success }]}
						icon={<Check size={16} color={colors.background} />}
					/>
				</View>
			</View>
		);
	};

	const list =
		workers.length === 0 ? (
			<ScrollView
				contentContainerStyle={[styles.emptyContent, contentPadding]}
				alwaysBounceVertical
				refreshControl={
					<RefreshControl
						refreshing={isRefreshing}
						onRefresh={handleRefresh}
						tintColor={colors.primary}
						colors={[colors.primary]}
					/>
				}
			>
				{/* An empty tab on a staffed shift is a different message from a shift
          nobody is on at all — `counts.total` is what tells them apart. */}
				<EmptyState
					title={t("emptyTitle")}
					description={t(
						isShiftEmpty ? "emptyShiftDescription" : "emptyTabDescription",
					)}
				/>
			</ScrollView>
		) : (
			<FlashList
				data={workers}
				renderItem={renderItem}
				keyExtractor={(item) => item.id}
				contentContainerStyle={{ ...styles.listContent, ...contentPadding }}
				ItemSeparatorComponent={Separator}
				onRefresh={handleRefresh}
				refreshing={isRefreshing}
				ListHeaderComponent={
					<TouchableOpacity
						onPress={toggleSelectAll}
						activeOpacity={0.7}
						style={[styles.selectAllRow, { borderColor: colors.border }]}
					>
						<Checkbox checked={isAllSelected} />
						<Text variant="muted" style={styles.selectAllLabel}>
							{t("selectAll", { count: workers.length })}
						</Text>
					</TouchableOpacity>
				}
			/>
		);

	const tabConfig: TabConfig[] = [
		{
			value: ShiftPendingTabs.Shift,
			title: shiftPendingCount
				? `${t("tabs.shift")} (${shiftPendingCount})`
				: t("tabs.shift") },
		{
			value: ShiftPendingTabs.Job,
			title: jobPendingCount
				? `${t("tabs.job")} (${jobPendingCount})`
				: t("tabs.job") },
	];

	return (
		<View
			style={[
				styles.container,
				{ paddingTop: isDesktop ? 16 : isIOS ? 0 : insets.top },
			]}
		>
			<View style={[styles.innerWrap, isDesktop && styles.desktopWrap]}>
				{/* Which shift these decisions belong to */}
				<View surface="transparent" style={styles.header}>
					{isDesktop && (
						<Pressable
							onPress={() =>
								goBackOrHome(
									shiftDetail?.id
										? `/employer/shifts/${shiftDetail.id}/pending`
										: "/employer",
								)
							}
							accessibilityRole="button"
							accessibilityLabel={t("translation:common.back", {
								defaultValue: "Quay lại" })}
							style={styles.backBtn}
						>
							<ChevronLeft size={24} color={colors.primary} />
						</Pressable>
					)}
					<View surface="transparent" style={styles.headerText}>
						<Text variant="subheading" style={styles.title} numberOfLines={1}>
							{t("title")}
						</Text>
						{!!shiftDetail && (
							<Text variant="muted" style={styles.when}>
								{formatShiftWhen(shiftDetail.startTime, shiftDetail.endTime, t)}
							</Text>
						)}
					</View>
				</View>

				<TopTab
					config={tabConfig}
					activeValue={activeTab}
					onTabChange={(value) => handleChangeTab(value as ShiftPendingTab)}
				>
					{/* Wrapped, not two loose siblings: the list has to be given the space
            the bulk bar leaves, or it collapses to nothing. */}
					<View surface="transparent" style={styles.tabContent}>
						{/* Deciding one at a time gets tedious once a shift has a few */}
						{selectedIds.size > 0 && (
							<View
								surface="surface"
								style={[styles.bulkBar, { borderBottomColor: colors.border }]}
							>
								<Text style={styles.bulkCount}>
									{t("selected", { count: selectedIds.size })}
								</Text>
								<Button
									onPress={handleBulkReject}
									variant="outline"
									size="sm"
									style={{ borderColor: colors.danger }}
									textStyle={{ color: colors.danger }}
									label={t("reject")}
								/>
								<Button
									onPress={handleBulkApprove}
									size="sm"
									style={{ backgroundColor: colors.success }}
									label={t("approve")}
								/>
							</View>
						)}
						<View surface="transparent" style={styles.listWrapper}>
							{list}
						</View>
					</View>
				</TopTab>
			</View>

			{/* Assigning a slot approves at the same time, so on a shift with slots
          it stands in for the plain approve. */}
			{slotWorkers.length > 0 && (
				<SlotAssignmentModal
					isOpen
					workers={slotWorkers}
					onClose={handleCloseSlotPicker}
				/>
			)}
		</View>
	);
}

function Separator() {
	return <View surface="transparent" style={{ height: 8 }} />;
}

function Checkbox({ checked }: { checked: boolean }) {
	const { colors } = useTheme();
	return (
		<View
			surface="transparent"
			style={[
				styles.checkbox,
				{
					borderColor: checked ? colors.primary : colors.border,
					backgroundColor: checked ? colors.primary : "transparent" },
			]}
		>
			{checked && <Check size={12} color={colors.background} />}
		</View>
	);
}

function RosterUnavailable() {
	const { t } = useTranslate("view:shiftPendingWorker.");
	const { colors } = useTheme();
	const { isDesktop } = useResponsive();
	return (
		<View style={styles.centered}>
			<View style={[styles.innerWrap, isDesktop && styles.desktopWrap]}>
				{isDesktop && (
					<Pressable
						onPress={() =>
							goBackOrHome("/employer")
						}
						style={[styles.backBtn, { marginBottom: 16 }]}
					>
						<ChevronLeft size={24} color={colors.primary} />
					</Pressable>
				)}
				<View surface="transparent" style={styles.centeredInner}>
					<AlertCircle size={32} color={colors.textMuted} />
					<Text variant="subheading">{t("unavailable")}</Text>
					<Text variant="muted" style={styles.centeredHint}>
						{t("unavailableHint")}
					</Text>
				</View>
			</View>
		</View>
	);
}

/** "Monday, 5/9 · 08:00 – 12:00" — the day, then the hours worked. */
function formatShiftWhen(
	startTime: string,
	endTime: string,
	t: ReturnType<typeof useTranslate>["t"],
) {
	const start = toDate(startTime);
	const weekday = t(
		`translation:calendar.days.long.${DAY_KEYS[start.getDay()]}`,
	);
	const from = formatDate({ date: start, template: "time" });
	const to = formatDate({ date: toDate(endTime), template: "time" });
	return `${weekday}, ${start.getDate()}/${start.getMonth() + 1} · ${from} – ${to}`;
}

const styles = StyleSheet.create({
	container: { flex: 1 },
	centered: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		gap: 8,
		padding: 32 },
	centeredHint: { textAlign: "center" },

	header: {
		flexDirection: "row",
		alignItems: "center",
		paddingHorizontal: 16,
		paddingBottom: 12,
		gap: 12 },
	headerText: { flex: 1, gap: 2 },
	title: { fontSize: 18 },
	when: { fontSize: 13 },
	backBtn: {
		width: 40,
		height: 40,
		borderRadius: 20,
		alignItems: "center",
		justifyContent: "center" },
	innerWrap: { flex: 1, width: "100%" },
	desktopWrap: { maxWidth: 760, alignSelf: "center" },
	centeredInner: { alignItems: "center", justifyContent: "center", gap: 8 },

	tabContent: { flex: 1 },
	listWrapper: { flex: 1 },
	bulkBar: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		paddingHorizontal: 16,
		paddingVertical: 10,
		borderBottomWidth: StyleSheet.hairlineWidth },
	bulkCount: { flex: 1, fontSize: 13, fontWeight: "600" },

	listContent: { paddingHorizontal: 16 },
	// flexGrow, not flex: the content has to fill the viewport so EmptyState's
	// own flex:1 can centre it, and so the pull gesture has something to grab.
	emptyContent: { flexGrow: 1, paddingHorizontal: 16 },

	selectAllRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		paddingVertical: 10,
		paddingHorizontal: 4,
		marginBottom: 8,
		borderBottomWidth: StyleSheet.hairlineWidth },
	selectAllLabel: { fontSize: 13 },

	row: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		borderWidth: 1,
		borderRadius: 12,
		paddingHorizontal: 14,
		paddingVertical: 10 },
	identity: {
		flex: 1,
		flexDirection: "row",
		alignItems: "center",
		gap: 12 },
	identityText: { flex: 1, gap: 2 },
	avatar: { width: 40, height: 40, borderRadius: 20 },
	name: { fontSize: 14, fontWeight: "500" },
	requestChip: { paddingHorizontal: 2 },
	actions: { flexDirection: "row", gap: 8 },
	actionBtn: { width: 34, height: 34, borderRadius: 8 },

	checkbox: {
		width: 20,
		height: 20,
		borderRadius: 6,
		borderWidth: 1.5,
		alignItems: "center",
		justifyContent: "center" } });
