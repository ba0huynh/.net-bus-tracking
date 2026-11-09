import useResponsive from "@/hooks/responsive.hook";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Header from "@/components/Header";
import LoadingScreen from "@/components/screens/Loading";
import LoginPromptScreen from "@/components/screens/LoginPrompt";
import View from "@/components/ui/view";
import { useAuth } from "@/features/auth/hooks/auth.context";
import WeekCalendarView from "@/features/availability/components/WeekViewCalendar";
import { useSchedules } from "@/features/availability/schedule.query";

export default function Availability() {
	const { auth, isLoading: isPending } = useAuth().state;
	const insets = useSafeAreaInsets();
	const { isDesktop } = useResponsive();
	const { data: schedules, isError } = useSchedules();

	if (isPending) {
		return <LoadingScreen />;
	}

	if (!auth) return <LoginPromptScreen />;
	if (schedules === undefined && !isError) return <LoadingScreen />;

	const content = (
		<View
			surface="background"
			style={{
				flex: 1,
				paddingBottom: insets.bottom,
				paddingTop: isDesktop ? 0 : insets.top }}
		>
			<Header />
			<WeekCalendarView />
		</View>
	);

	return content;
}
