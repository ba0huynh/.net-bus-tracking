import { useLocalSearchParams } from "expo-router";
import TripAdminView from "@/views/admin/trip-admin-view";

export default function AdminTripScreen() {
	const { id } = useLocalSearchParams<{ id: string }>();
	return <TripAdminView key={id} tripId={Number(id)} />;
}
