import { useLocalSearchParams } from "expo-router";
import LoadingScreen from "@/components/screens/Loading";
import LoginPromptScreen from "@/components/screens/LoginPrompt";
import { useAuth } from "@/features/auth/hooks/auth.context";
import ShiftDetailWorkerView from "@/views/shift-detail-worker/shift-detail-worker-view";

/**
 * Worker shift detail screen: accessible from the calendar tab, shift cards,
 * notifications, or deep links. Displays full shift details, workplace,
 * employer, attendance actions (check-in/check-out), and submitted reports.
 */
export default function ShiftDetailsScreen() {
	const {
		state: { auth, isLoading },
	} = useAuth();
	const { shiftId } = useLocalSearchParams<{ shiftId: string }>();

	if (isLoading) return <LoadingScreen />;
	if (!auth) return <LoginPromptScreen />;
	if (!shiftId) return null;

	return <ShiftDetailWorkerView shiftId={shiftId} />;
}
