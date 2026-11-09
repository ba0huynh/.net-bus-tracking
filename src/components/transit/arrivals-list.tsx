import { useQueries } from "@tanstack/react-query";
import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import { operationsApi } from "@/api/endpoints/operations";
import { useStopArrivals } from "@/api/queries/public.queries";
import { qk } from "@/api/query-keys";
import type { Arrival } from "@/api/types";
import { formatTime, minutesUntil } from "@/common/format/time";
import QueryState, { EmptyState } from "@/components/query-state";
import RouteBadge from "@/components/route-badge";
import StatusBadge from "@/components/status-badge";
import ListRow from "@/components/ui/list-row";
import Text from "@/components/ui/text";
import { useRouteLookup } from "@/features/network/network.hooks";
import { useTheme } from "@/hooks/contexts/theme.context";

/**
 * "When is my bus?": the arrivals at a stop, soonest first. A GPS estimate is
 * shown as minutes; without reliable GPS (ScheduledOnly / Unavailable) only
 * the timetable time is shown, never a guess — as the doc asks.
 */
export default function ArrivalsList({
	stopId,
	limit,
}: {
	stopId: number;
	limit?: number;
}) {
	const { t } = useTranslation();
	const query = useStopArrivals(stopId);
	const arrivals = (query.data?.arrivals ?? []).slice(0, limit);
	const routes = useRouteLookup();

	// Arrivals name the trip, not the route: read each trip once (cached).
	const trips = useQueries({
		queries: arrivals.map((a) => ({
			queryKey: qk.trips.public(a.tripId),
			queryFn: () => operationsApi.getTrip(a.tripId),
			staleTime: 30_000,
		})),
	});

	return (
		<QueryState
			query={query}
			isEmpty={(d) => d.arrivals.length === 0}
			empty={
				<EmptyState
					title={t("arrivals.none")}
					description={t("arrivals.noneHint")}
				/>
			}
		>
			{() => (
				<View>
					{arrivals.map((a, i) => {
						const trip = trips[i]?.data;
						const route = trip ? routes.get(trip.routeId) : undefined;
						return (
							<ListRow
								key={`${a.tripId}-${i}`}
								left={
									<RouteBadge code={route?.code ?? "?"} color={route?.color} />
								}
								title={
									trip?.publicHeadsign ?? t("arrivals.trip", { id: a.tripId })
								}
								subtitle={trip?.vehicle?.publicLabel ?? undefined}
								right={<Eta arrival={a} />}
								onPress={() => router.push(`/trip/${a.tripId}`)}
							/>
						);
					})}
				</View>
			)}
		</QueryState>
	);
}

export function Eta({ arrival }: { arrival: Arrival }) {
	const { t } = useTranslation();
	const { colors } = useTheme();
	const predicted = minutesUntil(arrival.predictedArrivalAtUtc);
	if (predicted !== null) {
		return (
			<View style={styles.eta}>
				<Text style={[styles.minutes, { color: colors.success }]}>
					{predicted <= 0
						? t("arrivals.now")
						: t("arrivals.minutes", { count: predicted })}
				</Text>
				<Text variant="caption">
					{formatTime(arrival.predictedArrivalAtUtc)}
				</Text>
			</View>
		);
	}
	return (
		<View style={styles.eta}>
			<Text style={styles.minutes}>
				{formatTime(arrival.scheduledArrivalAtUtc)}
			</Text>
			<StatusBadge status={arrival.status} />
		</View>
	);
}

const styles = StyleSheet.create({
	eta: { alignItems: "flex-end", gap: 2 },
	minutes: { fontSize: 16, fontWeight: "800" },
});
