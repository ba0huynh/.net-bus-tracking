import { router } from "expo-router";
import { LocateFixed, Navigation, X } from "lucide-react-native";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
	ActivityIndicator,
	Pressable,
	ScrollView,
	StyleSheet,
	View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";
import { useRouteVehicles, useStops } from "@/api/queries/public.queries";
import { shadows } from "@/common/styles/shadow";
import BusMap from "@/components/map/bus-map";
import type {
	MapFocus,
	MapRouteLine,
	MapStop,
	MapVehicle,
} from "@/components/map/map.types";
import RouteBadge from "@/components/route-badge";
import StatusBadge from "@/components/status-badge";
import ArrivalsList from "@/components/transit/arrivals-list";
import Button from "@/components/ui/button";
import Text from "@/components/ui/text";
import useDeviceLocation from "@/features/location/use-device-location";
import {
	stopsOfRoute,
	useAllRouteDetails,
	useTripWithRoute,
} from "@/features/network/network.hooks";
import { useRouteLiveUpdates } from "@/features/realtime/tracking-hub";
import { useTheme } from "@/hooks/contexts/theme.context";
import useResponsive from "@/hooks/responsive.hook";

type Selection =
	| { kind: "stop"; id: number }
	| { kind: "vehicle"; id: number; tripId: number }
	| null;

/**
 * The passenger home: the whole network on the map. Pick a route to see its
 * buses move live; tap a stop for its next arrivals, a bus for its trip.
 */
export default function PassengerMapView() {
	const { t } = useTranslation();
	const { colors } = useTheme();
	const insets = useSafeAreaInsets();
	const { isDesktop } = useResponsive();
	const routes = useAllRouteDetails();
	const allStops = useStops();
	const [routeId, setRouteId] = useState<number | null>(null);
	const [selection, setSelection] = useState<Selection>(null);
	const [focus, setFocus] = useState<MapFocus | null>(null);
	const device = useDeviceLocation();
	// The position now follows the device; rounded to ~100 m so nearby stops
	// are fetched again only after a real move, not on every update.
	const near = device.location
		? {
				lat: Math.round(device.location.latitude * 1000) / 1000,
				lon: Math.round(device.location.longitude * 1000) / 1000,
			}
		: null;
	const nearby = useStops(near ? { ...near, radiusMeters: 1500 } : {}, !!near);

	const selectedRoute = routes.find((r) => r.id === routeId);
	const vehicles = useRouteVehicles(routeId);
	useRouteLiveUpdates(routeId);

	const lines = useMemo<MapRouteLine[]>(
		() =>
			routes.flatMap((r) =>
				r.patterns.map((p) => ({
					id: p.id,
					color: r.color,
					coordinates: p.geometry.coordinates,
					dimmed: routeId !== null && r.id !== routeId,
				})),
			),
		[routes, routeId],
	);

	const stops = useMemo<MapStop[]>(() => {
		const source = selectedRoute
			? [...stopsOfRoute(selectedRoute).values()]
			: (allStops.data?.items ?? []);
		return source.map((s) => ({
			id: s.id,
			latitude: s.latitude,
			longitude: s.longitude,
			name: s.name,
			selected: selection?.kind === "stop" && selection.id === s.id,
		}));
	}, [selectedRoute, allStops.data, selection]);

	const buses = useMemo<MapVehicle[]>(
		() =>
			(vehicles.data?.vehicles ?? []).map((v) => ({
				id: v.vehicleId,
				latitude: v.latitude,
				longitude: v.longitude,
				headingDegrees: v.headingDegrees,
				freshness: v.freshness,
				color: selectedRoute?.color,
				label: selectedRoute?.code,
			})),
		[vehicles.data, selectedRoute],
	);

	const pickRoute = (id: number | null) => {
		setRouteId(id);
		setSelection(null);
		const r = routes.find((x) => x.id === id);
		if (r) {
			setFocus({
				kind: "bounds",
				coordinates: r.patterns.flatMap((p) => p.geometry.coordinates),
				key: `route-${r.id}`,
			});
		}
	};

	const locate = async () => {
		const here = await device.locate();
		if (here)
			setFocus({
				kind: "center",
				center: here,
				zoom: 15,
				key: `me-${Date.now()}`,
			});
		else Toast.show({ type: "info", text1: t("map.locationUnavailable") });
	};

	/** Journey planning, from the device when it is known. */
	const openJourney = (to?: {
		latitude: number;
		longitude: number;
		name: string;
	}) => {
		const here = device.location;
		router.push({
			pathname: "/journey",
			params: {
				...(here
					? {
							fromLat: String(here.latitude),
							fromLon: String(here.longitude),
							fromName: t("journey.myLocation"),
						}
					: {}),
				...(to
					? {
							toLat: String(to.latitude),
							toLon: String(to.longitude),
							toName: to.name,
						}
					: {}),
			},
		});
	};

	const fabBottom = selection || device.location ? 300 : 24;

	const selectedStop =
		selection?.kind === "stop"
			? (stops.find((s) => s.id === selection.id) ??
				allStops.data?.items.find((s) => s.id === selection.id))
			: undefined;

	return (
		<View style={styles.root}>
			<BusMap
				routes={lines}
				stops={stops}
				vehicles={buses}
				focus={focus}
				userLocation={device.location}
				onStopPress={(id) => setSelection({ kind: "stop", id })}
				onVehiclePress={(id) => {
					const v = vehicles.data?.vehicles.find((x) => x.vehicleId === id);
					if (v) setSelection({ kind: "vehicle", id, tripId: v.tripId });
				}}
				onMapPress={() => setSelection(null)}
			/>

			{/* Route chips */}
			<View
				style={[styles.top, { top: insets.top + 10 }]}
				pointerEvents="box-none"
			>
				<ScrollView
					horizontal
					showsHorizontalScrollIndicator={false}
					contentContainerStyle={styles.chips}
				>
					<Chip active={routeId === null} onPress={() => pickRoute(null)}>
						<Text style={styles.chipText}>{t("map.allRoutes")}</Text>
					</Chip>
					{routes.map((r) => (
						<Chip
							key={r.id}
							active={routeId === r.id}
							onPress={() => pickRoute(r.id)}
						>
							<RouteBadge code={r.code} color={r.color} size="sm" />
							<Text style={styles.chipText} numberOfLines={1}>
								{r.name}
							</Text>
						</Chip>
					))}
				</ScrollView>
			</View>

			{/* Directions */}
			<Pressable
				onPress={() => openJourney()}
				accessibilityLabel={t("map.directions")}
				style={[
					styles.fab,
					shadows.md,
					{ backgroundColor: colors.primary, bottom: fabBottom + 60 },
				]}
			>
				<Navigation size={22} color="#fff" />
			</Pressable>

			{/* Locate me */}
			<Pressable
				onPress={locate}
				accessibilityLabel={t("map.nearMe")}
				style={[
					styles.fab,
					shadows.md,
					{
						backgroundColor: colors.background,
						bottom: fabBottom,
					},
				]}
			>
				{device.status === "locating" ? (
					<ActivityIndicator color={colors.primary} />
				) : (
					<LocateFixed size={22} color={colors.primary} />
				)}
			</Pressable>

			{/* Bottom panel */}
			{selection || device.location || selectedRoute ? (
				<View
					style={[
						styles.panel,
						shadows.lg,
						isDesktop && styles.panelDesktop,
						{ backgroundColor: colors.background },
					]}
				>
					{selection?.kind === "stop" && selectedStop ? (
						<PanelSection
							title={selectedStop.name}
							onClose={() => setSelection(null)}
							action={
								<>
									<Button
										size="sm"
										label={t("journey.goHere")}
										onPress={() => openJourney(selectedStop)}
									/>
									<Button
										size="sm"
										variant="outline"
										label={t("common.details")}
										onPress={() => router.push(`/stop/${selectedStop.id}`)}
									/>
								</>
							}
						>
							<ArrivalsList stopId={selectedStop.id} limit={3} />
						</PanelSection>
					) : selection?.kind === "vehicle" ? (
						<VehiclePanel
							tripId={selection.tripId}
							onClose={() => setSelection(null)}
						/>
					) : selectedRoute ? (
						<PanelSection
							title={selectedRoute.name}
							onClose={() => pickRoute(null)}
							action={
								<Button
									size="sm"
									label={t("map.viewRoute")}
									onPress={() => router.push(`/route/${selectedRoute.id}`)}
								/>
							}
						>
							<Text variant="muted">
								{t("map.liveBuses", { count: buses.length })}
							</Text>
						</PanelSection>
					) : device.location ? (
						<PanelSection title={t("map.nearbyStops")}>
							<ScrollView style={styles.nearList}>
								{(nearby.data?.items ?? []).slice(0, 20).map((s) => (
									<Pressable
										key={s.id}
										style={styles.nearRow}
										onPress={() => {
											setSelection({ kind: "stop", id: s.id });
											setFocus({
												kind: "center",
												center: {
													latitude: s.latitude,
													longitude: s.longitude,
												},
												zoom: 16,
											});
										}}
									>
										<Text style={{ fontWeight: "700" }}>{s.name}</Text>
										<Text variant="caption">{s.address ?? s.code}</Text>
									</Pressable>
								))}
							</ScrollView>
							{nearby.data && nearby.data.items.length === 0 ? (
								<Text variant="muted">{t("map.noNearbyStops")}</Text>
							) : null}
						</PanelSection>
					) : null}
				</View>
			) : null}
		</View>
	);
}

function VehiclePanel({
	tripId,
	onClose,
}: {
	tripId: number;
	onClose: () => void;
}) {
	const { t } = useTranslation();
	const { trip, route } = useTripWithRoute(tripId);
	return (
		<PanelSection
			title={trip.data?.publicHeadsign ?? t("arrivals.trip", { id: tripId })}
			onClose={onClose}
			action={
				<Button
					size="sm"
					label={t("map.viewTrip")}
					onPress={() => router.push(`/trip/${tripId}`)}
				/>
			}
		>
			<View style={styles.vehicleRow}>
				{route ? <RouteBadge code={route.code} color={route.color} /> : null}
				<Text style={{ fontWeight: "700" }}>
					{trip.data?.vehicle?.publicLabel ?? ""}
				</Text>
				<StatusBadge status={trip.data?.status} />
			</View>
			{trip.data?.progressPercent != null ? (
				<Text variant="muted">
					{t("trip.progress", {
						percent: Math.round(trip.data.progressPercent),
					})}
				</Text>
			) : null}
		</PanelSection>
	);
}

function PanelSection({
	title,
	action,
	onClose,
	children,
}: {
	title: string;
	action?: React.ReactNode;
	onClose?: () => void;
	children: React.ReactNode;
}) {
	const { colors } = useTheme();
	return (
		// Shrinks to the panel's height so a list inside it can scroll.
		<View style={{ gap: 8, flexShrink: 1 }}>
			<View style={styles.panelHead}>
				<Text style={styles.panelTitle} numberOfLines={1}>
					{title}
				</Text>
				{action}
				{onClose ? (
					<Pressable onPress={onClose} hitSlop={10}>
						<X size={20} color={colors.textMuted} />
					</Pressable>
				) : null}
			</View>
			{children}
		</View>
	);
}

function Chip({
	active,
	onPress,
	children,
}: {
	active: boolean;
	onPress: () => void;
	children: React.ReactNode;
}) {
	const { colors } = useTheme();
	return (
		<Pressable
			onPress={onPress}
			style={[
				styles.chip,
				shadows.sm,
				{
					backgroundColor: active ? colors.primarySubtle : colors.background,
					borderColor: active ? colors.primary : colors.border,
				},
			]}
		>
			{children}
		</Pressable>
	);
}

const styles = StyleSheet.create({
	root: { flex: 1 },
	top: { position: "absolute", left: 0, right: 0 },
	chips: { paddingHorizontal: 12, gap: 8 },
	chip: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		paddingHorizontal: 10,
		paddingVertical: 6,
		borderRadius: 999,
		borderWidth: 1,
		maxWidth: 240,
	},
	chipText: { flexShrink: 1, fontSize: 13, fontWeight: "700" },
	fab: {
		position: "absolute",
		right: 16,
		width: 48,
		height: 48,
		borderRadius: 24,
		alignItems: "center",
		justifyContent: "center",
	},
	panel: {
		position: "absolute",
		left: 12,
		right: 12,
		bottom: 12,
		borderRadius: 18,
		padding: 16,
		maxHeight: 280,
	},
	panelDesktop: { right: undefined, width: 420 },
	panelHead: { flexDirection: "row", alignItems: "center", gap: 10 },
	panelTitle: { flex: 1, fontSize: 17, fontWeight: "800" },
	nearList: { flexGrow: 0, flexShrink: 1 },
	nearRow: { paddingVertical: 8, gap: 2 },
	vehicleRow: { flexDirection: "row", alignItems: "center", gap: 10 },
});
