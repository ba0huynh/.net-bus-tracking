import { router } from "expo-router";
import { Accessibility, Bell, BellOff } from "lucide-react-native";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";
import {
	useSaveSubscription,
	useSubscriptions,
} from "@/api/queries/passenger.queries";
import {
	useRoute,
	useRouteVehicles,
	useTimetable,
	useUpcomingTrips,
} from "@/api/queries/public.queries";
import type { RouteDetail } from "@/api/types";
import { formatServiceSeconds, formatTime, todayIso } from "@/common/format/time";
import DateStepper from "@/components/date-stepper";
import Screen from "@/components/layout/screen";
import BusMap from "@/components/map/bus-map";
import QueryState, { EmptyState } from "@/components/query-state";
import RouteBadge from "@/components/route-badge";
import StatusBadge from "@/components/status-badge";
import AlertCard from "@/components/transit/alert-card";
import FavoriteButton from "@/components/transit/favorite-button";
import ListRow from "@/components/ui/list-row";
import Segmented from "@/components/ui/segmented";
import Text from "@/components/ui/text";
import { useSession } from "@/features/auth/session";
import { useRouteLiveUpdates } from "@/features/realtime/tracking-hub";
import { useTheme } from "@/hooks/contexts/theme.context";

export default function RouteDetailView({ routeId }: { routeId: number }) {
	const { t } = useTranslation();
	const query = useRoute(routeId);
	if (!query.data) {
		return (
			<Screen title={t("routes.route")} back>
				<QueryState query={query}>{() => null}</QueryState>
			</Screen>
		);
	}
	return <RouteDetailContent route={query.data} />;
}

function RouteDetailContent({ route }: { route: RouteDetail }) {
	const { t } = useTranslation();
	const { colors } = useTheme();
	const [patternId, setPatternId] = useState(route.patterns[0]?.id ?? 0);
	const [tab, setTab] = useState<"stops" | "timetable" | "alerts">("stops");
	const [date, setDate] = useState(todayIso());
	const pattern =
		route.patterns.find((p) => p.id === patternId) ?? route.patterns[0];
	const vehicles = useRouteVehicles(route.id);
	const timetable = useTimetable(route.id, date);
	const upcoming = useUpcomingTrips(
		{ routeId: route.id, routePatternId: pattern?.id, limit: 6 },
		tab === "timetable",
	);
	useRouteLiveUpdates(route.id);

	const buses = (vehicles.data?.vehicles ?? []).map((v) => ({
		id: v.vehicleId,
		latitude: v.latitude,
		longitude: v.longitude,
		headingDegrees: v.headingDegrees,
		freshness: v.freshness,
		color: route.color,
		label: route.code,
	}));
	const line = pattern
		? [
				{
					id: pattern.id,
					color: route.color,
					coordinates: pattern.geometry.coordinates,
				},
			]
		: [];
	const stops = (pattern?.stops ?? []).flatMap((s) =>
		s.stop
			? [
					{
						id: s.stopId,
						latitude: s.stop.latitude,
						longitude: s.stop.longitude,
						name: s.stop.name,
					},
				]
			: [],
	);
	const focus = useMemo(
		() =>
			pattern
				? {
						kind: "bounds" as const,
						coordinates: pattern.geometry.coordinates,
						key: `p-${pattern.id}`,
					}
				: null,
		[pattern],
	);

	const departures = (timetable.data?.departures ?? [])
		.filter((d) => !pattern || d.patternId === pattern.id)
		.sort((a, b) => a.departureSeconds - b.departureSeconds);
	const firstDeparture = departures[0];
	const lastDeparture = departures[departures.length - 1];
	const hasNextDayDepartures = departures.some(
		(d) => d.departureSeconds >= NEXT_DAY_SECONDS,
	);

	return (
		<Screen
			back
			title={
				<View style={styles.titleRow}>
					<RouteBadge code={route.code} color={route.color} />
					<Text style={styles.title} numberOfLines={1}>
						{route.name}
					</Text>
				</View>
			}
			right={
				<>
					<SubscribeButton routeId={route.id} />
					<FavoriteButton kind="Route" id={route.id} />
				</>
			}
		>
			{route.description ? (
				<Text variant="muted">{route.description}</Text>
			) : null}

			{route.patterns.length > 1 ? (
				<Segmented
					value={String(patternId)}
					onChange={(v) => setPatternId(Number(v))}
					options={route.patterns.map((p) => ({
						value: String(p.id),
						label: p.name,
					}))}
				/>
			) : null}

			<View style={[styles.map, { borderColor: colors.border }]}>
				<BusMap
					routes={line}
					stops={stops}
					vehicles={buses}
					focus={focus}
					onStopPress={(id) => router.push(`/stop/${id}`)}
					onVehiclePress={(id) => {
						const v = vehicles.data?.vehicles.find((x) => x.vehicleId === id);
						if (v) router.push(`/trip/${v.tripId}`);
					}}
				/>
			</View>
			<Text variant="caption">
				{t("map.liveBuses", { count: buses.length })}
			</Text>

			<Segmented
				value={tab}
				onChange={setTab}
				options={[
					{ value: "stops", label: t("routes.tabStops") },
					{ value: "timetable", label: t("routes.timetable") },
					{
						value: "alerts",
						label: route.activeAlerts.length
							? `${t("nav.alerts")} (${route.activeAlerts.length})`
							: t("nav.alerts"),
					},
				]}
			/>

			{tab === "stops" ? (
				<View>
					{(pattern?.stops ?? []).map((s) => (
						<ListRow
							key={`${s.sequence}-${s.stopId}`}
							left={
								<View style={[styles.seq, { borderColor: route.color }]}>
									<Text style={styles.seqText}>{s.sequence}</Text>
								</View>
							}
							title={s.stop?.name ?? `#${s.stopId}`}
							subtitle={`${(s.distanceMeters / 1000).toFixed(1)} km`}
							right={
								s.stop?.isAccessible ? (
									<Accessibility size={18} color={colors.primary} />
								) : undefined
							}
							onPress={() => router.push(`/stop/${s.stopId}`)}
						/>
					))}
				</View>
			) : null}

			{tab === "timetable" ? (
				<View style={{ gap: 12 }}>
					{upcoming.data?.length ? (
						<View style={{ gap: 6 }}>
							<Text variant="subheading" style={{ fontWeight: "800" }}>
								{t("routes.upcomingTrips")}
							</Text>
							{upcoming.data.map((trip) => (
								<ListRow
									key={trip.id}
									title={`${formatTime(trip.plannedStartAtUtc)} · ${trip.publicHeadsign}`}
									subtitle={
										trip.vehicle
											? trip.vehicle.publicLabel || trip.vehicle.fleetNumber
											: t("trip.noVehicle")
									}
									right={<StatusBadge status={trip.status} />}
									onPress={() => router.push(`/trip/${trip.id}`)}
								/>
							))}
						</View>
					) : null}
					<DateStepper
						value={date}
						onChange={setDate}
						label={t("routes.serviceDate")}
					/>
					<QueryState
						query={timetable}
						isEmpty={() => departures.length === 0}
						empty={<EmptyState title={t("routes.noDepartures")} />}
					>
						{() => (
							<View style={{ gap: 10 }}>
								<View style={styles.summary}>
									<Text variant="muted">
										{t("routes.departureCount", { count: departures.length })}
									</Text>
									{firstDeparture && lastDeparture ? (
										<Text style={styles.span}>
											{`${formatDeparture(firstDeparture.departureSeconds)}–${formatDeparture(lastDeparture.departureSeconds)}`}
										</Text>
									) : null}
								</View>
								<View style={styles.grid}>
									{departures.map((d) => (
										<View
											key={`${d.tripPlanId}-${d.departureSeconds}`}
											style={[styles.time, { backgroundColor: colors.surface }]}
										>
											<Text style={styles.timeText}>
												{formatDeparture(d.departureSeconds)}
											</Text>
										</View>
									))}
								</View>
								<Text variant="caption">
									{t("routes.timetableNote")}
									{hasNextDayDepartures ? ` ${t("routes.nextDayNote")}` : ""}
								</Text>
							</View>
						)}
					</QueryState>
				</View>
			) : null}

			{tab === "alerts" ? (
				route.activeAlerts.length ? (
					<View style={{ gap: 10 }}>
						{route.activeAlerts.map((a) => (
							<AlertCard key={a.id} alert={a} onPress={() => {}} />
						))}
					</View>
				) : (
					<EmptyState title={t("alerts.none")} />
				)
			) : null}
		</Screen>
	);
}

/** Service seconds at or past this belong to the next calendar day. */
const NEXT_DAY_SECONDS = 24 * 3600;

/** formatServiceSeconds wraps past 24h, so mark after-midnight times "+1". */
function formatDeparture(seconds: number) {
	const time = formatServiceSeconds(seconds);
	return seconds >= NEXT_DAY_SECONDS ? `${time} +1` : time;
}

/** Delay notifications for this route (POST/PUT /me/subscriptions). */
function SubscribeButton({ routeId }: { routeId: number }) {
	const { t } = useTranslation();
	const { colors } = useTheme();
	const { isSignedIn } = useSession();
	const subs = useSubscriptions();
	const save = useSaveSubscription();
	const existing = subs.data?.items.find((s) => s.routeId === routeId);
	const on = !!existing?.isEnabled;

	return (
		<Pressable
			hitSlop={10}
			disabled={save.isPending}
			accessibilityLabel={
				on ? t("subscriptions.turnOff") : t("subscriptions.turnOn")
			}
			onPress={() => {
				if (!isSignedIn) return router.push("/signin");
				save.mutate({
					id: existing?.id,
					body: {
						routeId,
						subscriptionType: existing?.subscriptionType ?? "Delay",
						channel: existing?.channel ?? "InApp",
						isEnabled: !on,
					},
				});
			}}
		>
			{on ? (
				<Bell size={22} color={colors.primary} />
			) : (
				<BellOff size={22} color={colors.textMuted} />
			)}
		</Pressable>
	);
}

const styles = StyleSheet.create({
	titleRow: { flexDirection: "row", alignItems: "center", gap: 10 },
	title: { flex: 1, fontSize: 20, fontWeight: "800" },
	map: {
		height: 280,
		borderRadius: 16,
		overflow: "hidden",
		borderWidth: StyleSheet.hairlineWidth,
	},
	seq: {
		width: 28,
		height: 28,
		borderRadius: 14,
		borderWidth: 2.5,
		alignItems: "center",
		justifyContent: "center",
	},
	seqText: { fontSize: 12, fontWeight: "800" },
	summary: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
	},
	span: { fontSize: 15, fontWeight: "800", fontVariant: ["tabular-nums"] },
	grid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
	time: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 10 },
	timeText: { fontSize: 14, fontWeight: "700", fontVariant: ["tabular-nums"] },
});
