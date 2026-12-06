import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import { useRoute, useRouteVehicles } from "@/api/queries/public.queries";
import { formatTime } from "@/common/format/time";
import Screen from "@/components/layout/screen";
import BusMap from "@/components/map/bus-map";
import QueryState from "@/components/query-state";
import RouteBadge from "@/components/route-badge";
import StatusBadge from "@/components/status-badge";
import StopTimeline from "@/components/transit/stop-timeline";
import TripLocationCard from "@/components/transit/trip-location-card";
import Card from "@/components/ui/card";
import Text from "@/components/ui/text";
import {
	stopsOfRoute,
	useTripWithRoute,
} from "@/features/network/network.hooks";
import {
	useRouteLiveUpdates,
	useTripLiveUpdates,
} from "@/features/realtime/tracking-hub";
import { useTheme } from "@/hooks/contexts/theme.context";

/** One trip as a passenger sees it: where the bus is and its stops. */
export default function TripDetailView({ tripId }: { tripId: number }) {
	const { t } = useTranslation();
	const { colors } = useTheme();
	const { trip } = useTripWithRoute(tripId);
	const routeId = trip.data?.routeId;
	const route = useRoute(routeId);
	const vehicles = useRouteVehicles(routeId);
	useTripLiveUpdates(tripId);
	useRouteLiveUpdates(routeId);

	const pattern = route.data?.patterns.find(
		(p) => p.id === trip.data?.routePatternId,
	);
	const position = vehicles.data?.vehicles.find((v) => v.tripId === tripId);
	const stops = useMemo(() => stopsOfRoute(route.data), [route.data]);
	const color = route.data?.color ?? colors.primary;

	const focus = useMemo(() => {
		if (position) {
			return {
				kind: "center" as const,
				center: { latitude: position.latitude, longitude: position.longitude },
				zoom: 15,
				key: `trip-${tripId}`,
			};
		}
		return pattern
			? {
					kind: "bounds" as const,
					coordinates: pattern.geometry.coordinates,
					key: `trip-${tripId}`,
				}
			: null;
	}, [position, pattern, tripId]);

	return (
		<Screen
			back
			title={trip.data?.publicHeadsign ?? t("trip.title")}
			subtitle={route.data?.name}
			onRefresh={() => trip.refetch()}
		>
			<QueryState query={trip}>
				{(data) => (
					<>
						<Card style={styles.summary}>
							{route.data ? (
								<RouteBadge code={route.data.code} color={color} size="lg" />
							) : null}
							<View style={{ flex: 1, gap: 4 }}>
								<Text style={styles.vehicle}>
									{data.vehicle?.publicLabel ?? t("trip.noVehicle")}
								</Text>
								{(data.direction ?? pattern?.direction) ? (
									<Text variant="caption">
										{t(
											`trip.direction.${data.direction ?? pattern?.direction}`,
											{
												defaultValue: data.direction ?? pattern?.direction,
											},
										)}
									</Text>
								) : null}
								<Text variant="muted">
									{t("trip.plannedStart", {
										time: formatTime(data.plannedStartAtUtc),
									})}
								</Text>
								<View style={styles.badges}>
									<StatusBadge status={data.status} />
									{position ? (
										<StatusBadge status={position.freshness} />
									) : null}
								</View>
							</View>
						</Card>

						{data.progressPercent != null ? (
							<View style={{ gap: 6 }}>
								<View
									style={[styles.track, { backgroundColor: colors.surface }]}
								>
									<View
										style={[
											styles.fill,
											{
												width: `${Math.min(100, data.progressPercent)}%`,
												backgroundColor: color,
											},
										]}
									/>
								</View>
								<Text variant="caption">
									{t("trip.progress", {
										percent: Math.round(data.progressPercent),
									})}
								</Text>
							</View>
						) : null}

						<TripLocationCard location={data.location} />

						<View style={[styles.map, { borderColor: colors.border }]}>
							<BusMap
								routes={
									pattern
										? [
												{
													id: pattern.id,
													color,
													coordinates: pattern.geometry.coordinates,
												},
											]
										: []
								}
								stops={[...stops.values()].map((s) => ({
									id: s.id,
									latitude: s.latitude,
									longitude: s.longitude,
									name: s.name,
									selected: s.id === data.nextStopId,
								}))}
								vehicles={
									position
										? [
												{
													id: position.vehicleId,
													latitude: position.latitude,
													longitude: position.longitude,
													headingDegrees: position.headingDegrees,
													freshness: position.freshness,
													color,
													label: route.data?.code,
												},
											]
										: []
								}
								focus={focus}
							/>
						</View>

						<Card>
							<Text variant="subheading" style={styles.section}>
								{t("trip.stops")}
							</Text>
							<StopTimeline
								stopTimes={data.stopTimesSnapshot}
								stops={stops}
								nextStopId={data.nextStopId}
								color={color}
							/>
						</Card>
					</>
				)}
			</QueryState>
		</Screen>
	);
}

const styles = StyleSheet.create({
	summary: { flexDirection: "row", alignItems: "center", gap: 14 },
	vehicle: { fontSize: 17, fontWeight: "800" },
	badges: { flexDirection: "row", gap: 6 },
	track: { height: 8, borderRadius: 4, overflow: "hidden" },
	fill: { height: 8, borderRadius: 4 },
	map: {
		height: 260,
		borderRadius: 16,
		overflow: "hidden",
		borderWidth: StyleSheet.hairlineWidth,
	},
	section: { fontWeight: "800", marginBottom: 8 },
});
