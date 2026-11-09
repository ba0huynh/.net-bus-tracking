import { FlashList } from "@shopify/flash-list";
import { useLocalSearchParams } from "expo-router";
import { BriefcaseBusiness } from "lucide-react-native";
import { useState } from "react";
import { Platform, RefreshControl, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import DesktopBackBar from "@/components/desktop-back-bar";
import MascotLoading from "@/components/mascot/mascot-loading";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import {
	useEmployerProfile,
	useEmployerPublicJobs,
} from "@/features/employer-profile/employer-profile.query";
import JobSearchCard from "@/features/job-search/components/JobSearchCard";
import type { JobSearchType } from "@/features/job-search/search.type";
import { useTheme } from "@/hooks/contexts/theme.context";
import usePlatform from "@/hooks/platform.hook";
import useResponsive from "@/hooks/responsive.hook";
import useTranslate from "@/hooks/translate.hook";

const NO_JOBS: JobSearchType[] = [];

export default function EmployerJobsView() {
	const { userId } = useLocalSearchParams<{ userId: string }>();
	const { t } = useTranslate("view:employerProfile.");
	const { colors } = useTheme();
	const { isIOS } = usePlatform();
	const { isDesktop } = useResponsive();
	const insets = useSafeAreaInsets();

	const profileQuery = useEmployerProfile(userId);
	const jobsQuery = useEmployerPublicJobs(userId);
	const jobs = jobsQuery.data ?? NO_JOBS;
	const employerName = profileQuery.data?.employer.name;

	const [isRefreshing, setIsRefreshing] = useState(false);

	async function handleRefresh() {
		setIsRefreshing(true);
		try {
			await Promise.all([profileQuery.refetch(), jobsQuery.refetch()]);
		} finally {
			setIsRefreshing(false);
		}
	}

	const title = employerName
		? t("jobsTitle", { name: employerName })
		: t("theirJobs");

	const header = !isDesktop ? (
		<View surface="transparent" style={styles.header}>
			<Text variant="heading" style={styles.title}>
				{title}
			</Text>
			{!jobsQuery.isLoading && (
				<Text variant="caption">
					{t("jobsPosted", { count: jobs.length })}
				</Text>
			)}
		</View>
	) : null;

	return (
		<View style={[styles.container, { backgroundColor: colors.background }]}>
			<DesktopBackBar title={title} maxWidth={720} />
			<View surface="transparent" style={styles.wideWrap}>
				<FlashList
					data={jobs}
					keyExtractor={(item) => item.id}
					ListHeaderComponent={header}
					renderItem={({ item }) => <JobSearchCard job={item} />}
					contentContainerStyle={{
						...styles.listContent,
						paddingTop: isDesktop ? 8 : 16 + (isIOS ? 0 : insets.top),
						paddingBottom: insets.bottom + 16,
					}}
					alwaysBounceVertical
					refreshControl={
						<RefreshControl
							refreshing={isRefreshing}
							onRefresh={handleRefresh}
							tintColor={colors.primary}
							colors={[colors.primary]}
						/>
					}
					ListEmptyComponent={
						jobsQuery.isLoading ? (
							<MascotLoading />
						) : (
							<View surface="transparent" style={styles.empty}>
								<View
									surface="transparent"
									style={[
										styles.emptyIcon,
										{ backgroundColor: `${colors.primary}18` },
									]}
								>
									<BriefcaseBusiness size={28} color={colors.primary} />
								</View>
								<Text variant="muted" style={styles.emptyText}>
									{t("noJobs")}
								</Text>
							</View>
						)
					}
				/>
			</View>
		</View>
	);
}

const styles = StyleSheet.create({
	container: {
		flex: 1,
	},
	wideWrap: {
		flex: 1,
		width: "100%",
		maxWidth: Platform.OS === "web" ? 720 : 1400,
		alignSelf: "center",
	},
	listContent: {
		paddingBottom: 16,
	},
	header: {
		gap: 4,
		paddingHorizontal: 16,
		paddingBottom: 12,
	},
	title: {
		fontSize: 22,
	},
	empty: {
		alignItems: "center",
		gap: 12,
		paddingVertical: 48,
		paddingHorizontal: 16,
	},
	emptyIcon: {
		width: 64,
		height: 64,
		borderRadius: 32,
		alignItems: "center",
		justifyContent: "center",
	},
	emptyText: {
		fontSize: 14,
		textAlign: "center",
	},
});
