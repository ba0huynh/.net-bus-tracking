import { useLocalSearchParams } from "expo-router";
import StopDetailView from "@/views/passenger/stop-detail-view";

export default function StopScreen() {
	const { stopId } = useLocalSearchParams<{ stopId: string }>();
	return <StopDetailView key={stopId} stopId={Number(stopId)} />;
}
