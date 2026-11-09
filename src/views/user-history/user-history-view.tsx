import { router, useLocalSearchParams } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { useState } from "react";
import { StyleSheet} from "react-native";
import useResponsive from "@/hooks/responsive.hook";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { TopTab } from "@/components/top-tab";
import { Button } from "@/components/ui/button";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useTheme } from "@/hooks/contexts/theme.context";
import useTranslate from "@/hooks/translate.hook";
import PastJobPost from "./components/past-job-post";
import PastJobWork from "./components/past-job-work";

type Tab = "work" | "post";

export default function UserHistoryView() {
	const { username } = useLocalSearchParams<{ username: string }>();
	const { t } = useTranslate("screens.userProfile.");
	const { colors } = useTheme();
	const insets = useSafeAreaInsets();
	const { isDesktop } = useResponsive();
	const [activeTab, setActiveTab] = useState<Tab>("work");

	const tabConfig = [
		{ value: "work", title: t("historyModal.jobsWorked") },
		{ value: "post", title: t("historyModal.jobsPosted") },
	];

	const content = (
		<View style={styles.container}>
			<View style={[styles.innerContent, isDesktop && styles.desktopWrap]}>
				<View
					surface="transparent"
					style={[
						styles.header,
						{ paddingTop: isDesktop ? 16 : insets.top + 8 },
					]}
				>
					<Button
						onPress={() =>
							router.canGoBack() ? router.back() : router.replace("/")
						}
						variant="ghost"
						size="icon"
						style={styles.headerButton}
						icon={<ChevronLeft size={24} color={colors.primary} />}
					/>
					<Text variant="subheading" style={styles.headerTitle} numberOfLines={1}>
						{t("jobHistory")}
					</Text>
					<View surface="transparent" style={styles.headerButton} />
				</View>

				<TopTab
					config={tabConfig}
					activeValue={activeTab}
					onTabChange={(value) => setActiveTab(value as Tab)}
				>
					{activeTab === "work" ? (
						<PastJobWork username={username} />
					) : (
						<PastJobPost username={username} />
					)}
				</TopTab>
			</View>
		</View>
	);

	return content;
}

const styles = StyleSheet.create({
	container: { flex: 1 },
	innerContent: {
		flex: 1,
		width: "100%" },
	desktopWrap: {
		maxWidth: 720,
		alignSelf: "center" },
	header: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		paddingHorizontal: 8,
		paddingBottom: 12 },
	headerButton: {
		width: 40,
		height: 40 },
	headerTitle: {
		flex: 1,
		fontSize: 17,
		textAlign: "center" } });
