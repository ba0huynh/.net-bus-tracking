import {
	BriefcaseBusiness,
	ClipboardClock,
	MessageCircleMore,
	User,
} from "lucide-react-native";
import { useTranslation } from "react-i18next";
import BottomTab, { type BottomTabConfig } from "@/components/bottom-tab";
import { useHasEmployerActivity } from "@/features/employer-activity/employer-activity.query";

export default function EmployerTabLayout() {
	const { t } = useTranslation();
	// Anything in the queues inside the screen is worth a dot on the tab.
	const hasPendingWorkersAlert = useHasEmployerActivity();

	const TAB_CONFIG: BottomTabConfig[] = [
		{
			Icon: BriefcaseBusiness,
			name: "index",
			title: t("drawer.jobs", "Jobs"),
		},
		{
			name: "activities",
			title: t("screens.employerPending.title"),
			Icon: ClipboardClock,
			showBadge: hasPendingWorkersAlert,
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
		},
	];

	// Switching back to the worker view lives in the profile settings now.
	return <BottomTab config={TAB_CONFIG} />;
}
