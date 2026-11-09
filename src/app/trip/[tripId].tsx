import { useLocalSearchParams } from "expo-router";
import TripDetailView from "@/views/passenger/trip-detail-view";

export default function TripScreen() {
	const { tripId } = useLocalSearchParams<{ tripId: string }>();
	return <TripDetailView key={tripId} tripId={Number(tripId)} />;
}
