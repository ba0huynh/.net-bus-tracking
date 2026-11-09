import { FlashList } from "@shopify/flash-list";
import { Trash2 } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Platform, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import MascotLoading from "@/components/mascot/mascot-loading";
import { ConfirmModal } from "@/components/modals/Confirm";
import { Button } from "@/components/ui/button";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import AdBanner from "@/features/ads/components/ad-banner";
import { useTheme } from "@/hooks/contexts/theme.context";
import DeletedJobCard from "@/views/home-employer/components/deleted-job-card";
import JobCard from "@/views/home-employer/components/job-card";
import HomeEmployerEmpty from "./components/empty";
import HomeEmployerHeader from "./components/header";
import HomeEmployerLoading from "./components/loading";
import useHomeEmployerView from "./home-employer-view.hook";

export default function HomeEmployerView() {
	const {
		jobs,
		isLoading,
		handleRefresh,
		isRefreshing,
		showDeleted,
		toggleDeleted,
		isLoadingDeleted,
		restoreJob,
		restoringId,
		purgeJobs,
		purging,
	} = useHomeEmployerView();
	const { colors } = useTheme();
	const [confirmPurgeAll, setConfirmPurgeAll] = useState(false);
	/** Only the jobs this person may delete for good — the button is for them. */
	const canPurgeAny = showDeleted && jobs.some((job) => job.canPurge);
	const { t } = useTranslation();
	const insets = useSafeAreaInsets();
	// Desktop web: job cards in single column inside a centered page.
	const cols = 1;
	if (isLoading) return <HomeEmployerLoading />;
	return (
		<View style={styles.container}>
			<View surface="transparent" style={styles.wideWrap}>
				<FlashList
					numColumns={cols}
					showsVerticalScrollIndicator={cols === 1}
					ListHeaderComponent={
						<>
							<HomeEmployerHeader
								showDeleted={showDeleted}
								onToggleDeleted={toggleDeleted}
							/>
							<HeaderSpacer />
							{/* What the list below has become, and what happens to it. */}
							{showDeleted && (
								<Text variant="muted" style={styles.binHint}>
									{t("screens.employerPostJob.deletedJobs.hint")}
								</Text>
							)}
							{canPurgeAny && (
								<Button
									onPress={() => setConfirmPurgeAll(true)}
									loading={purging === "all"}
									disabled={purging !== null}
									variant="outline"
									size="sm"
									icon={<Trash2 size={16} color={colors.danger} />}
									label={t("screens.employerPostJob.deletedJobs.purgeAll")}
									textStyle={{ color: colors.danger }}
									style={[styles.purgeAll, { borderColor: colors.danger }]}
								/>
							)}
						</>
					}
					style={{ paddingTop: insets.top + 16, paddingHorizontal: 16 }}
					onRefresh={handleRefresh}
					ItemSeparatorComponent={JobSeparator}
					refreshing={isRefreshing}
					ListEmptyComponent={
						// The bin has its own first-load and its own empty line; the
						// live list's say "post a job", which is not what is wanted there.
						showDeleted ? (
							isLoadingDeleted ? (
								<MascotLoading
									title={t("screens.employerPostJob.deletedJobs.loading")}
								/>
							) : (
								<Text variant="muted" style={styles.binEmpty}>
									{t("screens.employerPostJob.deletedJobs.empty")}
								</Text>
							)
						) : (
							<HomeEmployerEmpty />
						)
					}
					// After the last job, never between cards: an ad beside a card's
					// buttons is how accidental clicks happen. Not on the empty state,
					// where it would be the only thing on screen.
					ListFooterComponent={
						jobs.length > 0 && !showDeleted ? (
							<AdBanner style={styles.ad} />
						) : null
					}
					data={jobs}
					// Its own list: a deleted job's card has nothing to press, and
					// a different key keeps one list's rows from being reused for the other.
					key={`${showDeleted ? "deleted" : "live"}-${cols}`}
					renderItem={({ item }) => (
						<View
							surface="transparent"
							style={Platform.OS === "web" ? styles.gridCell : undefined}
						>
							{showDeleted ? (
								<DeletedJobCard
									job={item}
									onRestore={() => restoreJob(item.id)}
									restoring={restoringId === item.id}
									onPurge={() => purgeJobs(item.id)}
									purging={purging === item.id}
									busy={purging !== null}
								/>
							) : (
								<JobCard job={item} />
							)}
						</View>
					)}
				/>
			</View>
			<ConfirmModal
				visible={confirmPurgeAll}
				title={t("screens.employerPostJob.deletedJobs.confirmPurgeAll")}
				description={t(
					"screens.employerPostJob.deletedJobs.confirmPurgeAllDescription",
				)}
				confirmLabel={t("screens.employerPostJob.deletedJobs.purgeAll")}
				variant="destructive"
				onConfirm={() => {
					setConfirmPurgeAll(false);
					void purgeJobs();
				}}
				onCancel={() => setConfirmPurgeAll(false)}
			/>
		</View>
	);
}
const styles = StyleSheet.create({
	purgeAll: { alignSelf: "flex-start", marginTop: 12 },
	container: {
		flex: 1,
	},
	wideWrap: {
		flex: 1,
		width: "100%",
		maxWidth: Platform.OS === "web" ? 720 : 1400,
		alignSelf: "center",
	},
	gridCell: { flex: 1, paddingHorizontal: 8 },
	// The list has 16px side padding; the adaptive banner is sized to the
	// screen, so it cancels that rather than being cropped by it.
	ad: { marginHorizontal: -16, marginVertical: 16 },
	binHint: { fontSize: 13, lineHeight: 19, marginBottom: 16 },
	binEmpty: { textAlign: "center", paddingVertical: 48 },
});

function HeaderSpacer() {
	return <View style={{ height: 16 }} />;
}

function JobSeparator() {
	const { colors } = useTheme();
	return <View style={{ height: 1, backgroundColor: colors.border }} />;
}
