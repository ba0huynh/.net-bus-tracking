import { FlashList } from "@shopify/flash-list";
import { router, Stack, useLocalSearchParams } from "expo-router";
import { Check, ChevronLeft } from "lucide-react-native";
import {
	Platform,
	Pressable,
	RefreshControl,
	ScrollView,
	StyleSheet,
	TouchableOpacity,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import DesktopBackBar from "@/components/desktop-back-bar";
import WorkerExitHistory from "@/components/employer/worker-exit-history";
import MascotLoading from "@/components/mascot/mascot-loading";
import EmptyState from "@/components/screens/Empty";
import LoginPromptScreen from "@/components/screens/LoginPrompt";
import { type TabConfig, TopTab } from "@/components/top-tab";
import { Button } from "@/components/ui/button";
import Image from "@/components/ui/image";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { DAY_KEYS } from "@/constants/date";
import type { PendingApplicantJobType } from "@/features/job/types/pending-worker-employer.type";
import { useTheme } from "@/hooks/contexts/theme.context";
import usePlatform from "@/hooks/platform.hook";
import useResponsive from "@/hooks/responsive.hook";
import useTranslate from "@/hooks/translate.hook";
import { formatDate, toDate } from "@/services/date.service";
import useHiddenWorkerView, {
	type ExitFilter,
	ExitFilters,
	type HiddenShiftRow,
	type HiddenTab,
	HiddenTabs,
} from "@/views/hidden-worker/hidden-worker-view.hook";

/**
 * The one decision this screen offers. Everyone here is already off the job or
 * the shift, so a refusal would change nothing — approval is what puts them
 * back on, and the row leaves the list once it lands.
 */
const ApproveButton = ({
	loading,
	onPress,
}: {
	loading: boolean;
	onPress: () => void;
}) => {
	const { t } = useTranslate("view:hiddenWorkers.");
	const { colors } = useTheme();
	return (
		<Button
			onPress={onPress}
			size="icon"
			loading={loading}
			accessibilityLabel={t("approve")}
			style={[styles.approveBtn, { backgroundColor: colors.success }]}
			icon={<Check size={16} color={colors.background} />}
		/>
	);
};

/**
 * Approval, handed down rather than pulled from the hook: `useHiddenWorkerView`
 * owns this screen's state and its fetch, so calling it per card would give
 * every card a list of its own to load.
 */
type ApproveProps = {
	approve: (
		scope: { shiftId: string } | { jobId: string },
		workerId: string,
	) => void;
	isApproving: (scopeId: string, workerId: string) => boolean;
};

/** Same shape as the pending screen's card, so the two read as a pair. */
const ShiftCard = ({
	row,
	approve,
	isApproving,
}: { row: HiddenShiftRow } & ApproveProps) => {
	const { colors } = useTheme();
	const { t } = useTranslate("view:hiddenWorkers.");

	return (
		<View
			surface="background"
			style={[styles.card, { borderColor: colors.border }]}
		>
			<View surface="transparent" style={styles.cardHeader}>
				<TouchableOpacity
					onPress={() => router.push(`/employer/shifts/${row.shiftId}`)}
					activeOpacity={0.7}
					accessibilityRole="button"
					style={styles.cardHeading}
				>
					{/* `title` is the *job's* title, despite living on the shift object. */}
					{!!row.title && (
						<Text
							variant="subheading"
							style={styles.jobTitle}
							numberOfLines={1}
						>
							{row.title}
						</Text>
					)}
					<Text style={[styles.when, { color: colors.textMuted }]}>
						{formatShiftWhen(row, t)}
					</Text>
				</TouchableOpacity>
			</View>

			{row.workers.map((worker) => (
				<TouchableOpacity
					key={worker.id}
					onPress={() =>
						router.push(`/employer/jobs/${row.jobId}/workers/${worker.id}`)
					}
					activeOpacity={0.7}
					accessibilityRole="button"
					accessibilityLabel={worker.name}
					style={[styles.workerRow, { borderTopColor: colors.border }]}
				>
					<Image source={worker.image} style={styles.avatar} />
					<View surface="transparent" style={styles.workerText}>
						<Text style={styles.workerName} numberOfLines={1}>
							{worker.name}
						</Text>
						{/* Only the exits actually on the row — normally one line, since
                the server clears the other two when it records an exit. */}
						<WorkerExitHistory worker={worker} />
					</View>
					{/* Right-aligned, where the pending screen puts its decision buttons */}
					<ApproveButton
						loading={isApproving(row.shiftId, worker.id)}
						onPress={() => approve({ shiftId: row.shiftId }, worker.id)}
					/>
				</TouchableOpacity>
			))}
		</View>
	);
};

/**
 * The job side: applicants who left the job before ever reaching a shift, so
 * there is no shift to group under and no times to show.
 */
const JobCard = ({
	job,
	approve,
	isApproving,
}: { job: PendingApplicantJobType } & ApproveProps) => {
	const { colors } = useTheme();
	const { t } = useTranslate("view:hiddenWorkers.");

	return (
		<View
			surface="background"
			style={[styles.card, { borderColor: colors.border }]}
		>
			<View surface="transparent" style={styles.cardHeader}>
				<TouchableOpacity
					onPress={() => router.push(`/employer/jobs/${job.jobId}`)}
					activeOpacity={0.7}
					accessibilityRole="button"
					style={styles.cardHeading}
				>
					{/* Jobs can be saved without a title, so this is never assumed. */}
					<Text variant="subheading" style={styles.jobTitle} numberOfLines={1}>
						{job.title || t("untitledJob")}
					</Text>
				</TouchableOpacity>
			</View>

			{job.workers.map((worker) => (
				<TouchableOpacity
					key={worker.id}
					onPress={() =>
						router.push(`/employer/jobs/${job.jobId}/workers/${worker.id}`)
					}
					activeOpacity={0.7}
					accessibilityRole="button"
					accessibilityLabel={worker.name}
					style={[styles.workerRow, { borderTopColor: colors.border }]}
				>
					<Image source={worker.image} style={styles.avatar} />
					<View surface="transparent" style={styles.workerText}>
						<Text style={styles.workerName} numberOfLines={1}>
							{worker.name}
						</Text>
						{/* Only the exits actually on the row — normally one line, since
                the server clears the other two when it records an exit. */}
						<WorkerExitHistory worker={worker} />
					</View>
					<ApproveButton
						loading={isApproving(job.jobId, worker.id)}
						onPress={() => approve({ jobId: job.jobId }, worker.id)}
					/>
				</TouchableOpacity>
			))}
		</View>
	);
};

const HiddenWorkerView = () => {
	const { t } = useTranslate("view:hiddenWorkers.");
	const { colors } = useTheme();
	const { isIOS } = usePlatform();
	const insets = useSafeAreaInsets();
	const { shiftId } = useLocalSearchParams<{ shiftId?: string }>();
	const { isDesktop } = useResponsive();

	const handleBack = () => {
		if (shiftId) {
			router.replace(`/employer/shifts/${shiftId}`);
		} else if (router.canGoBack()) {
			router.back();
		} else {
			router.replace("/employer");
		}
	};
	const {
		isSignedIn,
		hasJobTab,
		activeTab,
		setActiveTab,
		shiftRows,
		shiftTotal,
		jobRows,
		jobTotal,
		exitFilter,
		selectExit,
		approve,
		isApproving,
		isLoading,
		isRefreshing,
		hasFailed,
		handleRefresh,
		reload,
	} = useHiddenWorkerView();

	if (!isSignedIn) return <LoginPromptScreen />;

	// iOS gets the stack header; Android has none, so the title clears the
	// status bar itself.
	const headerPadding = 12 + (isIOS ? 0 : insets.top);
	const contentPadding = {
		paddingTop: 4,
		paddingBottom: 16 + insets.bottom,
	};

	const chips: ExitFilter[] = [
		ExitFilters.All,
		ExitFilters.Left,
		ExitFilters.Denied,
		ExitFilters.Kicked,
	];

	const filterRow = (
		<ScrollView
			horizontal
			showsHorizontalScrollIndicator={false}
			// flexGrow: 0 is load-bearing. A horizontal ScrollView has no intrinsic
			// height, so as a flex child it stretches to fill everything the list has
			// not claimed — the chip row ends up as tall as the screen.
			style={styles.chipsScroller}
			contentContainerStyle={styles.chips}
			// The row is short; without this it can steal the vertical drag.
			directionalLockEnabled
		>
			{chips.map((chip) => {
				const isActive = chip === exitFilter;
				return (
					<TouchableOpacity
						key={chip}
						onPress={() => selectExit(chip)}
						activeOpacity={0.7}
						accessibilityRole="button"
						accessibilityState={{ selected: isActive }}
						style={[
							styles.chip,
							{
								borderColor: isActive ? colors.primary : colors.border,
								backgroundColor: isActive
									? colors.primary + "14"
									: "transparent",
							},
						]}
					>
						<Text
							style={[
								styles.chipText,
								{ color: isActive ? colors.primary : colors.textMuted },
							]}
						>
							{t(`filters.${chip}`)}
						</Text>
					</TouchableOpacity>
				);
			})}
		</ScrollView>
	);

	// A ScrollView so the pull gesture still works with nothing to pull against.
	// Empty is the normal state for a healthy employer — and an unknown or
	// someone else's id lands here too — so it is worded as "nobody", never as
	// "not found".
	const emptyList = (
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
			<EmptyState
				icon={hasFailed ? "cloud-offline-outline" : "eye-off-outline"}
				title={hasFailed ? t("loadFailedTitle") : t("emptyTitle")}
				description={
					hasFailed ? t("loadFailedDescription") : t("emptyDescription")
				}
				// EmptyState is flex:1 and centres itself, so the retry has to be its
				// own action — appended after it, it would sink to the bottom of the
				// screen away from the message it belongs to.
				actionLabel={hasFailed ? t("retry") : undefined}
				onAction={hasFailed ? reload : undefined}
			/>
		</ScrollView>
	);

	const spinner = (
		<View surface="transparent" style={styles.centered}>
			<MascotLoading />
		</View>
	);

	const shiftList = isLoading ? (
		spinner
	) : !shiftRows.length ? (
		emptyList
	) : (
		<FlashList
			data={shiftRows}
			keyExtractor={(item) => item.key}
			renderItem={({ item }) => (
				<ShiftCard row={item} approve={approve} isApproving={isApproving} />
			)}
			contentContainerStyle={{ ...styles.list, ...contentPadding }}
			ItemSeparatorComponent={Separator}
			onRefresh={handleRefresh}
			refreshing={isRefreshing}
		/>
	);

	const jobList = isLoading ? (
		spinner
	) : !jobRows.length ? (
		emptyList
	) : (
		<FlashList
			data={jobRows}
			keyExtractor={(item) => item.jobId}
			renderItem={({ item }) => (
				<JobCard job={item} approve={approve} isApproving={isApproving} />
			)}
			contentContainerStyle={{ ...styles.list, ...contentPadding }}
			ItemSeparatorComponent={Separator}
			onRefresh={handleRefresh}
			refreshing={isRefreshing}
		/>
	);

	// Counts in the label, as the shift pending screen does — here they are the
	// whole point of the tab, so a bare dot would undersell them.
	const tabConfig: TabConfig[] = [
		{
			value: HiddenTabs.Shift,
			title: shiftTotal
				? `${t("tabs.shift")} (${shiftTotal})`
				: t("tabs.shift"),
		},
		{
			value: HiddenTabs.Job,
			title: jobTotal ? `${t("tabs.job")} (${jobTotal})` : t("tabs.job"),
		},
	];

	const header = (
		<>
			<Stack.Screen
				options={{
					headerTitle: "",
					headerLeft: () => (
						<Pressable
							onPress={handleBack}
							hitSlop={{ top: 15, bottom: 15, left: 15, right: 150 }}
							accessibilityRole="button"
							accessibilityLabel={t("common.back", { defaultValue: "Quay lại" })}
							style={Platform.OS === "web" ? { paddingHorizontal: 12 } : undefined}
						>
							<ChevronLeft color={colors.primary} />
						</Pressable>
					),
				}}
			/>
			<DesktopBackBar title={t("title")} onBack={handleBack} />
			{!isDesktop && (
				<View
					surface="transparent"
					style={[styles.header, { paddingTop: headerPadding }]}
				>
					<Text variant="subheading" style={styles.headerTitle}>
						{t("title")}
					</Text>
				</View>
			)}
		</>
	);

	// Scoped to one shift there is no job-level list to switch to — an applicant
	// who never reached a shift cannot be filtered by one — so the tab bar is
	// dropped rather than shown with a single tab.
	if (!hasJobTab) {
		return (
			<View style={styles.container}>
				<View
					surface="transparent"
					style={[styles.innerWrap, isDesktop && styles.desktopWrap]}
				>
					{header}
					{filterRow}
					<View surface="transparent" style={styles.listWrapper}>
						{shiftList}
					</View>
				</View>
			</View>
		);
	}

	return (
		<View style={styles.container}>
			<View
				surface="transparent"
				style={[styles.innerWrap, isDesktop && styles.desktopWrap]}
			>
				{header}
				<TopTab
					config={tabConfig}
					activeValue={activeTab}
					onTabChange={(value) => setActiveTab(value as HiddenTab)}
				>
					{/* Wrapped, not loose siblings: the list has to be given the space the
            filter row leaves, or it collapses to nothing. */}
					<View surface="transparent" style={styles.tabContent}>
						{/* Above the list rather than above the tabs: the filter applies to
              whichever side is showing. */}
						{filterRow}
						<View surface="transparent" style={styles.listWrapper}>
							{activeTab === HiddenTabs.Shift ? shiftList : jobList}
						</View>
					</View>
				</TopTab>
			</View>
		</View>
	);
};

function Separator() {
	return <View surface="transparent" style={{ height: 12 }} />;
}

export default HiddenWorkerView;

/** "Monday, 5/9 · 08:00 – 12:00" — the same shape the pending list uses. */
function formatShiftWhen(
	shift: HiddenShiftRow,
	t: ReturnType<typeof useTranslate>["t"],
) {
	const start = toDate(shift.startTime);
	const weekday = t(
		`translation:calendar.days.long.${DAY_KEYS[start.getDay()]}`,
	);
	const from = formatDate({ date: start, template: "time" });
	const to = formatDate({ date: toDate(shift.endTime), template: "time" });
	return `${weekday}, ${start.getDate()}/${start.getMonth() + 1} · ${from} – ${to}`;
}

const styles = StyleSheet.create({
	container: { flex: 1 },
	innerWrap: { flex: 1, width: "100%" },
	desktopWrap: { maxWidth: 760, alignSelf: "center" },

	header: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		paddingHorizontal: 16,
	},
	headerTitle: { flex: 1, fontWeight: "700" },
	headerCount: { fontSize: 14, fontWeight: "700" },

	chipsScroller: { flexGrow: 0, flexShrink: 0 },
	chips: {
		paddingHorizontal: 16,
		paddingVertical: 12,
		gap: 8,
		alignItems: "center",
	},
	chip: {
		paddingHorizontal: 14,
		paddingVertical: 7,
		borderRadius: 999,
		borderWidth: 1,
	},
	chipText: { fontSize: 13, fontWeight: "600" },

	tabContent: { flex: 1 },
	listWrapper: { flex: 1 },
	list: { paddingHorizontal: 16 },
	// flexGrow, not flex: the content must fill the viewport so EmptyState's own
	// flex:1 can centre itself in it.
	emptyContent: { flexGrow: 1, paddingHorizontal: 16 },
	centered: { flex: 1, alignItems: "center", justifyContent: "center" },

	/* ── Shift card — mirrors the pending screen's ── */
	card: {
		borderWidth: 1,
		borderRadius: 12,
		paddingHorizontal: 14,
		paddingTop: 12,
	},
	cardHeader: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		paddingBottom: 12,
	},
	cardHeading: { flex: 1, gap: 2 },
	jobTitle: { fontSize: 15 },
	when: { fontSize: 12, fontWeight: "500" },

	/* ── Worker row ── */
	workerRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		paddingVertical: 10,
		borderTopWidth: 1,
	},
	avatar: { width: 36, height: 36, borderRadius: 18 },
	workerText: { flex: 1, gap: 2 },
	workerName: { fontSize: 14, fontWeight: "500" },
	// Same 34pt square the pending screen's decision buttons use.
	approveBtn: { width: 34, height: 34, borderRadius: 8, flexShrink: 0 },
});
