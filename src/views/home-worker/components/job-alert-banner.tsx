import { router } from "expo-router";
import { Bell, X } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, TouchableOpacity } from "react-native";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useJobSearchStore } from "@/features/job-search/search-job.store";
import { useTheme } from "@/hooks/contexts/theme.context";
import { useJobAlertPrompt } from "@/views/job-alert/hooks/job-alert-need-configure.hook";
import { useJobAlertBannerStore } from "@/views/job-alert/job-alert-banner.store";

/**
 * Above the job feed: set up a job alert to hear about new jobs without
 * opening the app.
 *
 * Shown while the alert still needs setting up (none, or one leaning on an
 * availability calendar with nothing ahead) or notifications are off — the
 * same rule as the badge on the alerts tab. Not over an empty feed, which
 * already says the same with its own button. Never again once closed or once
 * an alert has been saved — see `useJobAlertBannerStore`.
 *
 * Leads to the profile tab rather than straight to the alert screen: the row
 * that opens it is scrolled to and lit up there, so next time they know where
 * to find it.
 */
export default function JobAlertBanner() {
	const { t } = useTranslation();
	const { colors } = useTheme();
	const { show, userId } = useJobAlertPrompt();
	const hasJobs = useJobSearchStore((state) => state.jobSearch.length > 0);
	if (!show || !hasJobs || !userId) return null;

	return (
		<View
			style={[
				styles.card,
				{
					backgroundColor: colors.primaryMuted,
					borderColor: colors.primary + "33",
				},
			]}
		>
			<Pressable
				onPress={() =>
					router.navigate({
						pathname: "/profile",
						params: { highlight: "alerts" },
					})
				}
				accessibilityRole="button"
				style={styles.contentPressable}
			>
				<View
					surface="transparent"
					style={[styles.iconWrap, { backgroundColor: colors.primary }]}
				>
					<Bell size={18} color="#fff" strokeWidth={2.5} />
				</View>
				<View surface="transparent" style={styles.body}>
					<Text style={[styles.title, { color: colors.text }]}>
						{t("home.jobAlertBanner.title")}
					</Text>
					<Text variant="muted" style={styles.description}>
						{t("home.jobAlertBanner.description")}
					</Text>
					<Text style={[styles.action, { color: colors.primary }]}>
						{t("home.jobAlertBanner.button")}
					</Text>
				</View>
			</Pressable>
			<TouchableOpacity
				onPress={() => useJobAlertBannerStore.getState().hide(userId)}
				hitSlop={10}
				accessibilityRole="button"
				accessibilityLabel={t("common.close")}
				style={styles.close}
			>
				<X size={16} color={colors.textMuted} />
			</TouchableOpacity>
		</View>
	);
}

const styles = StyleSheet.create({
	card: {
		flexDirection: "row",
		alignItems: "flex-start",
		gap: 12,
		marginHorizontal: 20,
		marginBottom: 16,
		padding: 14,
		borderRadius: 16,
		borderWidth: 1,
	},
	contentPressable: {
		flex: 1,
		flexDirection: "row",
		alignItems: "flex-start",
		gap: 12,
	},
	iconWrap: {
		width: 36,
		height: 36,
		borderRadius: 18,
		alignItems: "center",
		justifyContent: "center",
	},
	body: { flex: 1, gap: 4 },
	title: { fontSize: 15, fontWeight: "700" },
	description: { fontSize: 13, lineHeight: 19 },
	action: { fontSize: 14, fontWeight: "700", marginTop: 4 },
	close: { padding: 2 },
});
