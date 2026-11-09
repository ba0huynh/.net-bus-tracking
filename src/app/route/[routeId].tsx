import { useLocalSearchParams } from "expo-router";
import RouteDetailView from "@/views/passenger/route-detail-view";

export default function RouteScreen() {
	const { routeId } = useLocalSearchParams<{ routeId: string }>();
	return <RouteDetailView key={routeId} routeId={Number(routeId)} />;
}
