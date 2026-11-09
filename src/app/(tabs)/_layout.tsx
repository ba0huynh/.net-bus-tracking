import { Calendar, Home, MessageCircleMore, User } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import BottomTab, { type BottomTabConfig } from "@/components/bottom-tab";
import { useJobAlertPrompt } from "@/views/job-alert/hooks/job-alert-need-configure.hook";

export default function TabLayout() {
	const { t } = useTranslation();
	const { show: hasNotification } = useJobAlertPrompt();

	const TAB_CONFIG: BottomTabConfig[] = [
		{
			Icon: Home,
			name: "index",
			title: t("screens.tabs.home"),
		},
		{
			name: "calendar",
			title: t("screens.tabs.calendar"),
			Icon: Calendar,
		},
		{
			name: "chat",
			title: t("drawer.chat"),
			Icon: MessageCircleMore,
		},
		{
			name: "profile",
			title: t("screens.tabs.profile"),
			Icon: User,
			showBadge: hasNotification,
		},
	];

	// Switching to the employer view lives in the profile settings now.
	return <BottomTab config={TAB_CONFIG} />;
}
