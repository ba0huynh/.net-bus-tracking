import { Stack } from "expo-router";
import { RefreshControl, ScrollView, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import LoadingScreen from "@/components/screens/Loading";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useTheme } from "@/hooks/contexts/theme.context";
import usePlatform from "@/hooks/platform.hook";
import useTranslate from "@/hooks/translate.hook";
import {
	ExperienceSection,
	PostedJobsSection,
} from "./worker-profile-employer-view";
import useWorkerProfileEmployerView from "./worker-profile-employer-view.hook";

/**
 * A worker's record beyond this job, opened from their profile: the jobs they
 * have worked (and how many shifts) and the jobs they have posted themselves.
 * Reads the same profile the previous page loaded, so it opens without a wait.
 */
export default function WorkerHistoryEmployerView() {
	const { profile, isLoading, hasFailed, isRefreshing, handleRefresh } =
		useWorkerProfileEmployerView();
	const { t } = useTranslate("view:workerProfile.");
	const { colors } = useTheme();
	const { isIOS } = usePlatform();
	const insets = useSafeAreaInsets();

	const title = profile
		? t("historyTitleFor", { name: profile.worker.name })
		: t("historyButton");

	return (
		<View style={styles.container}>
			<Stack.Screen options={{ headerTitle: title }} />
			{isLoading ? (
				<LoadingScreen />
			) : hasFailed || !profile ? (
				<View style={styles.centered}>
					<Text variant="muted">{t("unavailable")}</Text>
				</View>
			) : (
				<ScrollView
					contentContainerStyle={[
						styles.content,
						{
							paddingTop: 16 + (isIOS ? 0 : insets.top),
							paddingBottom: insets.bottom + 16,
						},
					]}
					refreshControl={
						<RefreshControl
							refreshing={isRefreshing}
							onRefresh={handleRefresh}
							tintColor={colors.primary}
							colors={[colors.primary]}
						/>
					}
				>
					<ExperienceSection workHistory={profile.workHistory} />
					<PostedJobsSection postedJobs={profile.postedJobs} />
					{profile.workHistory.length === 0 &&
						profile.postedJobs.length === 0 && (
							<Text variant="muted" style={styles.empty}>
								{t("historyEmpty")}
							</Text>
						)}
				</ScrollView>
			)}
		</View>
	);
}

const styles = StyleSheet.create({
	container: { flex: 1 },
	content: { paddingHorizontal: 16, gap: 24 },
	centered: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		padding: 32,
	},
	empty: { textAlign: "center", paddingVertical: 32 },
});
