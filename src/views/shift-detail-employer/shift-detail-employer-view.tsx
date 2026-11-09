import { router, Stack } from "expo-router";
import { CheckCheck, ChevronLeft, EyeOff } from "lucide-react-native";
import {
	ActivityIndicator,
	Platform,
	RefreshControl,
	ScrollView,
	StyleSheet,
	Pressable,
	TouchableOpacity,
	useWindowDimensions,
	View,
} from "react-native";
import useResponsive from "@/hooks/responsive.hook";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { shadow } from "@/common/styles/shadow";
import { Decisions } from "@/common/types/action.type";
import MascotLoading from "@/components/mascot/mascot-loading";
import { Text } from "@/components/ui/font-text";
import AdBanner from "@/features/ads/components/ad-banner";
import { useTheme } from "@/hooks/contexts/theme.context";
import { goBackOrHome } from "@/hooks/useDefaultScreenOptions";
import useTranslate from "@/hooks/translate.hook";
import KickWorkersModal from "./components/kick-workers-modal";
import ShiftDetailHero from "./components/shift-detail-hero";
import SlotAssignmentModal from "./components/slot-assignment-modal";
import WorkerTabs from "./components/worker-tabs";
import useShiftDetailEmployerView from "./shift-detail-employer-view.hook";
export default function ShiftDetailEmployerView() {
	const { t } = useTranslate("view:shiftDetailEmployer.");
	// The bar sits over the home indicator / gesture bar, so its padding has to
	// clear whatever the device puts there.
	const insets = useSafeAreaInsets();
	const { colors } = useTheme();
	const { isDesktop } = useResponsive();

	const {
		shiftId,
		shiftDetail,
		slots,
		approvedWorkers,
		pendingWorkers,
		isRefreshing,
		isDue,
		canFinish,
		isFinishing,
		handleFinish,
		selectedUsers,
		showBulkKickConfirm,
		setShowBulkKickConfirm,
		showBulkSlotModal,
		setShowBulkSlotModal,
		handleRefresh,
		handleSelectUser,
		selectWorkers,
		handleChangeSlot,
		handleBulkKick,
	} = useShiftDetailEmployerView();

	const handleBack = () => {
		if (shiftDetail?.jobId) {
			router.replace(`/employer/jobs/${shiftDetail.jobId}/shifts`);
		} else if (router.canGoBack()) {
			router.back();
		} else {
			goBackOrHome(`/employer/shifts/${shiftId}`);
		}
	};

	if (!shiftDetail) {
		return (
			<View style={styles.centered}>
				<MascotLoading />
			</View>
		);
	}

	return (
		<>
			<ScrollView
				refreshControl={
					<RefreshControl
						refreshing={isRefreshing}
						onRefresh={handleRefresh}
						colors={["#2563eb"]} // Android spinner color
						tintColor="#2563eb" // iOS spinner color
					/>
				}
				style={styles.root}
				contentContainerStyle={styles.scroll}
			>
				{/* The people who are off the shift — left, turned down or removed —
            in the header, opposite the back arrow. Scoped with ?shiftId. */}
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
						headerRight: () => (
							<TouchableOpacity
								onPress={() =>
									router.push({
										pathname: "/employer/hidden-workers",
										params: { shiftId },
									})
								}
								activeOpacity={0.7}
								accessibilityRole="button"
								style={styles.hiddenHeaderBtn}
							>
								<EyeOff size={14} color="#64748b" />
								<Text style={styles.hiddenHeaderText}>{t("hidden")}</Text>
							</TouchableOpacity>
						),
					}}
				/>

				{isDesktop && (
					<View style={styles.desktopHeader}>
						<Pressable
							onPress={handleBack}
							accessibilityRole="button"
							accessibilityLabel={t("common.back", { defaultValue: "Quay lại" })}
							style={styles.backBtn}
						>
							<ChevronLeft size={24} color={colors.primary} />
						</Pressable>
						<Text style={[styles.desktopHeaderTitle, { color: colors.text }]}>
							{t("title", { defaultValue: "Chi tiết ca làm" })}
						</Text>
						<TouchableOpacity
							onPress={() =>
								router.push({
									pathname: "/employer/hidden-workers",
									params: { shiftId },
								})
							}
							activeOpacity={0.7}
							accessibilityRole="button"
							style={styles.hiddenHeaderBtn}
						>
							<EyeOff size={14} color="#64748b" />
							<Text style={styles.hiddenHeaderText}>{t("hidden")}</Text>
						</TouchableOpacity>
					</View>
				)}

				<View style={styles.desktopWrap}>
				{/* Which shift — one line. Its details have their own page. */}
				<ShiftDetailHero
					shift={shiftDetail}
					// A page, not a modal — the slot editor opens from inside it, and a
					// modal on a modal is the one stack that never behaves.
					onOpenDetails={() => router.push(`/employer/shifts/${shiftId}/edit?from=shift_detail`)}
					// A page, not a sheet: it has its own list, a QR per worker and a
					// refetch of its own. Only once the shift is finished — that is when
					// what each worker is owed gets settled.
					onOpenPayments={
						shiftDetail.status === "finished"
							? () => router.push(`/employer/shifts/${shiftId}/payments`)
							: undefined
					}
				/>

				{/* The page itself: who is on the shift, a tab at a time */}
				<WorkerTabs
					shiftId={shiftId}
					slots={slots}
					onShift={approvedWorkers}
					pending={pendingWorkers}
					selected={selectedUsers}
					onSelect={handleSelectUser}
					onSelectMany={selectWorkers}
					onChangeSlot={handleChangeSlot}
					onBulkChangeSlot={() => setShowBulkSlotModal(true)}
					onBulkRemove={() => setShowBulkKickConfirm(true)}
				/>

				{/* After every worker row, so it never sits beside one someone means
            to tap. Full width: the scroll has 16px side padding. */}
				<AdBanner style={styles.ad} />

				{/* Clears the sticky bar, so the last row is never behind it. */}
				<View style={{ height: canFinish ? 96 + insets.bottom : 32 }} />
				</View>
			</ScrollView>

			{/* The shift has started and is still open. Pinned rather than placed
          in the page: once it is under way it is the thing left to do here,
          and the worker list can run long. */}
			{canFinish && (
				<View
					style={[
						styles.finishBar,
						{ paddingBottom: styles.finishBar.paddingBottom + insets.bottom },
					]}
				>
					<View style={styles.finishBarInner}>
						<View style={styles.finishText}>
							<Text style={styles.finishTitle}>
								{t(isDue ? "finishTitle" : "finishEarlyTitle")}
							</Text>
							<Text style={styles.finishSubtitle}>
								{t(isDue ? "finishDescription" : "finishEarlyDescription")}
							</Text>
						</View>
						<TouchableOpacity
							onPress={handleFinish}
							activeOpacity={0.8}
							disabled={isFinishing}
							accessibilityRole="button"
							style={[styles.finishBtn, isFinishing && { opacity: 0.6 }]}
						>
							{isFinishing ? (
								<ActivityIndicator size="small" color="#fff" />
							) : (
								<CheckCheck size={16} color="#fff" />
							)}
							<Text style={styles.finishBtnText}>
								{t(isDue ? "finish" : "finishEarly")}
							</Text>
						</TouchableOpacity>
					</View>
				</View>
			)}

			{/* Modals */}
			{showBulkKickConfirm && (
				<KickWorkersModal
					names={[...selectedUsers].map((w) => w.name)}
					onConfirm={handleBulkKick}
					onCancel={() => setShowBulkKickConfirm(false)}
				/>
			)}

			{showBulkSlotModal && (
				<SlotAssignmentModal
					isOpen={showBulkSlotModal}
					workers={[...selectedUsers]}
					onClose={() => setShowBulkSlotModal(false)}
				/>
			)}
		</>
	);
}

const styles = StyleSheet.create({
	// Layout
	root: { flex: 1, backgroundColor: "#f8fafc" },
	scroll: { padding: 16, gap: 16 },
	desktopHeader: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		width: "100%",
		maxWidth: 880,
		alignSelf: "center",
		marginBottom: 4,
	},
	backBtn: {
		width: 40,
		height: 40,
		borderRadius: 20,
		alignItems: "center",
		justifyContent: "center",
	},
	desktopHeaderTitle: {
		fontSize: 18,
		fontWeight: "700",
	},
	desktopWrap: {
		width: "100%",
		maxWidth: 880,
		alignSelf: "center",
		gap: 20,
	},
	finishBarInner: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		gap: 12,
		width: "100%",
		maxWidth: 880,
		alignSelf: "center",
	},
	ad: { marginHorizontal: -16 },
	centered: { flex: 1, alignItems: "center", justifyContent: "center" },
	hiddenHeaderBtn: {
		flexDirection: "row",
		alignItems: "center",
		gap: 5,
		paddingHorizontal: 12,
		height: 32,
		borderRadius: 999,
		borderWidth: 1,
		borderColor: "#e2e8f0",
		// The web header puts it flush against the window edge otherwise.
		marginRight: Platform.OS === "web" ? 12 : 0,
	},
	hiddenHeaderText: { fontSize: 13, fontWeight: "600", color: "#64748b" },

	// Sticky "this shift is over" bar
	finishBar: {
		position: "absolute",
		left: 0,
		right: 0,
		bottom: 0,
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		paddingHorizontal: 16,
		paddingTop: 12,
		paddingBottom: 20,
		backgroundColor: "#fff",
		borderTopWidth: 1,
		borderTopColor: "#e2e8f0",
	},
	finishText: { flex: 1, gap: 2 },
	finishTitle: { fontSize: 14, fontWeight: "700", color: "#0f172a" },
	finishSubtitle: { fontSize: 12, color: "#64748b" },
	finishBtn: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
		height: 40,
		paddingHorizontal: 16,
		borderRadius: 10,
		backgroundColor: "#16a34a",
	},
	finishBtnText: { fontSize: 13, fontWeight: "700", color: "#fff" },

	// Avatar
	avatar: { width: 28, height: 28, borderRadius: 14 },

	// Section
	section: {
		backgroundColor: "#ffffff",
		borderRadius: 14,
		padding: 14,
		gap: 10,
		borderWidth: 1,
		borderColor: "#e2e8f0",
		...shadow({
			color: "#000",
			offsetX: 0,
			offsetY: 1,
			opacity: 0.04,
			blur: 4,
			elevation: 1,
		}),
	},
	sectionHeader: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
	},
	sectionHeaderRight: { flexDirection: "row", alignItems: "center", gap: 8 },
	sectionTitle: {
		fontSize: 12,
		fontWeight: "600",
		color: "#9ca3af",
		textTransform: "uppercase",
		letterSpacing: 0.8,
	},

	// Counts
	countBadge: {
		flexDirection: "row",
		alignItems: "center",
		gap: 4,
		backgroundColor: "#eff6ff",
		borderWidth: 1,
		borderColor: "#bfdbfe",
		borderRadius: 6,
		paddingHorizontal: 8,
		paddingVertical: 4,
	},
	countBadgeText: { fontSize: 11, fontWeight: "700", color: "#1d4ed8" },
	pendingBadge: {
		flexDirection: "row",
		alignItems: "center",
		gap: 4,
		backgroundColor: "#fffbeb",
		borderWidth: 1,
		borderColor: "#fde68a",
		borderRadius: 6,
		paddingHorizontal: 8,
		paddingVertical: 4,
	},
	pendingBadgeText: { fontSize: 11, fontWeight: "600", color: "#b45309" },
	hiddenBadge: {
		flexDirection: "row",
		alignItems: "center",
		gap: 4,
		backgroundColor: "#f8fafc",
		borderWidth: 1,
		borderColor: "#e2e8f0",
		borderRadius: 6,
		paddingHorizontal: 8,
		paddingVertical: 4,
	},
	hiddenBadgeText: { fontSize: 11, fontWeight: "600", color: "#64748b" },
	selectAllBtn: {
		flexDirection: "row",
		alignItems: "center",
		gap: 5,
		backgroundColor: "#f1f5f9",
		borderWidth: 1,
		borderColor: "#e2e8f0",
		borderRadius: 6,
		paddingHorizontal: 8,
		paddingVertical: 4,
	},
	selectAllText: { fontSize: 11, fontWeight: "500", color: "#475569" },

	// Bulk actions
	bulkActions: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		backgroundColor: "#f8fafc",
		borderRadius: 8,
		padding: 8,
		borderWidth: 1,
		borderColor: "#e2e8f0",
	},
	bulkCount: { flex: 1, fontSize: 12, color: "#374151", fontWeight: "600" },
	bulkBtn: {
		paddingHorizontal: 10,
		paddingVertical: 5,
		borderRadius: 6,
		backgroundColor: "#eff6ff",
	},
	bulkBtnText: { fontSize: 12, fontWeight: "600", color: "#2563eb" },
	bulkBtnDestructive: { backgroundColor: "#fef2f2" },
	bulkBtnDestructiveText: { color: "#ef4444" },

	// Worker list
	workerList: { gap: 4 },
	slotList: { gap: 8 },
	checkbox: {
		width: 13,
		height: 13,
		borderRadius: 3,
		borderWidth: 1.5,
		borderColor: "#d1d5db",
		backgroundColor: "#f9fafb",
		alignItems: "center",
		justifyContent: "center",
		flexShrink: 0,
	},
	checkboxSelected: { borderColor: "#2563eb", backgroundColor: "#2563eb" },
	checkboxInner: {
		width: 5,
		height: 5,
		borderRadius: 1,
		backgroundColor: "#ffffff",
	},
	moreBtn: { alignItems: "center", paddingVertical: 6 },
	moreBtnText: { fontSize: 12, color: "#2563eb", fontWeight: "500" },
	noWorker: { alignItems: "center", paddingVertical: 24, gap: 8 },
	noWorkerText: { fontSize: 13, fontWeight: "500", color: "#94a3b8" },

	// Unassigned
	unassignedBox: {
		borderWidth: 1,
		borderColor: "#fef3c7",
		borderRadius: 6,
		padding: 8,
		backgroundColor: "rgba(254,243,199,0.3)",
	},
	unassignedHeader: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
		minHeight: 24,
	},
	unassignedDot: {
		width: 6,
		height: 6,
		borderRadius: 3,
		backgroundColor: "#f59e0b",
	},
	unassignedTitle: {
		flex: 1,
		fontSize: 11,
		fontWeight: "600",
		color: "#92400e",
	},
	unassignedCount: { fontSize: 11, color: "#d97706" },
	unassignedWorkers: { marginTop: 4, paddingLeft: 18, gap: 2 },

	// Requests
	requestRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		padding: 10,
		backgroundColor: "#fef9f0",
		borderRadius: 8,
		borderWidth: 1,
		borderColor: "#fde68a",
	},
	requestDot: {
		width: 6,
		height: 6,
		borderRadius: 3,
		backgroundColor: "#f59e0b",
	},
	requestText: { flex: 1, fontSize: 13, color: "#374151", fontWeight: "500" },
});
