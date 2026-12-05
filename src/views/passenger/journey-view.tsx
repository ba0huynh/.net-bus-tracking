import { router } from "expo-router";
import {
	ArrowUpDown,
	Bus,
	ChevronLeft,
	ChevronRight,
	Clock,
	Footprints,
	LocateFixed,
	RefreshCw,
} from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
	ActivityIndicator,
	Pressable,
	ScrollView,
	StyleSheet,
	View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { errorMessage, isApiError } from "@/api/client";
import {
	type JourneyQuery,
	useJourneys,
	useStops,
} from "@/api/queries/public.queries";
import type { JourneyLeg, JourneyOption } from "@/api/types";
import { formatTime } from "@/common/format/time";
import type { Coordinate } from "@/common/interfaces/Location";
import { shadows } from "@/common/styles/shadow";
import { useGoBack } from "@/components/layout/screen";
import BusMap from "@/components/map/bus-map";
import type { MapFocus, MapMarker, MapStop } from "@/components/map/map.types";
import { EmptyState, Loading } from "@/components/query-state";
import RouteBadge from "@/components/route-badge";
import Badge, { type BadgeTone } from "@/components/ui/badge";
import Button from "@/components/ui/button";
import Text from "@/components/ui/text";
import {
	isLiveJourney,
	journeyBounds,
	journeyLines,
	journeyStops,
} from "@/features/journey/journey.utils";
import { useWalkPaths } from "@/features/journey/walk-route";
import useDeviceLocation from "@/features/location/use-device-location";
import {
	useAllRouteDetails,
	useRouteLookup,
} from "@/features/network/network.hooks";
import { useTheme } from "@/hooks/contexts/theme.context";
import useResponsive from "@/hooks/responsive.hook";

/** A start or end point: the device, a stop, or a tap on the map. */
export type JourneyPlace = Coordinate & { label: string };
type Field = "from" | "to";

const DEPART_OPTIONS = [0, 15, 30, 60] as const;
const RADIUS_OPTIONS = [500, 1000, 2000] as const;

const round6 = (n: number) => Math.round(n * 1e6) / 1e6;

/**
 * Journey planning (GET /api/v1/journeys): pick where from and where to on
 * the map — the device, a stop, or any point — and get bus options with the
 * expected arrival time, walking, waiting and transfers.
 */
export default function JourneyView({
	initialFrom,
	initialTo,
}: {
	initialFrom?: JourneyPlace | null;
	initialTo?: JourneyPlace | null;
}) {
	const { t } = useTranslation();
	const { colors } = useTheme();
	const insets = useSafeAreaInsets();
	const { isDesktop } = useResponsive();
	const goBack = useGoBack();
	const device = useDeviceLocation();
	const routes = useAllRouteDetails();
	const allStops = useStops();

	const [from, setFrom] = useState<JourneyPlace | null>(initialFrom ?? null);
	const [to, setTo] = useState<JourneyPlace | null>(initialTo ?? null);
	const [picking, setPicking] = useState<Field>(initialTo ? "from" : "to");
	const [departIn, setDepartIn] = useState<number>(0);
	const [maxTransfers, setMaxTransfers] = useState<0 | 1>(1);
	const [walkRadius, setWalkRadius] = useState<number>(1000);
	const [selected, setSelected] = useState(0);
	const [showLegs, setShowLegs] = useState(false);
	const [focus, setFocus] = useState<MapFocus | null>(null);

	const myLocation = (here: Coordinate): JourneyPlace => ({
		...here,
		label: t("journey.myLocation"),
	});

	// Opening this screen is the tap that asks for directions, so start from
	// the device when no origin was given.
	const located = useRef(false);
	// biome-ignore lint/correctness/useExhaustiveDependencies: once, on open
	useEffect(() => {
		if (initialFrom || located.current) return;
		located.current = true;
		void device.locate().then((here) => {
			if (here) setFrom((prev) => prev ?? myLocation(here));
		});
	}, []);

	const setPlace = (field: Field, place: JourneyPlace) => {
		if (field === "from") {
			setFrom(place);
			if (!to) setPicking("to");
		} else {
			setTo(place);
			if (!from) setPicking("from");
		}
	};

	const useMine = async () => {
		const here = await device.locate();
		if (here) setPlace("from", myLocation(here));
	};

	const swap = () => {
		setFrom(to);
		setTo(from);
	};

	const query: JourneyQuery | null = useMemo(
		() =>
			from && to
				? {
						fromLat: round6(from.latitude),
						fromLon: round6(from.longitude),
						toLat: round6(to.latitude),
						toLon: round6(to.longitude),
						walkRadiusMeters: walkRadius,
						maxTransfers,
						limit: 5,
						departIn,
					}
				: null,
		[from, to, walkRadius, maxTransfers, departIn],
	);
	const journeys = useJourneys(query);
	const results = journeys.data?.journeys ?? [];
	const active: JourneyOption | undefined = results[selected];

	// A new search starts from its first option, on the list.
	const searchKey = JSON.stringify(query);
	// biome-ignore lint/correctness/useExhaustiveDependencies: reset per search
	useEffect(() => {
		setSelected(0);
		setShowLegs(false);
	}, [searchKey]);

	// Camera: around both points, then around the chosen journey.
	const pointsKey =
		from && to
			? `${from.latitude},${from.longitude}>${to.latitude},${to.longitude}`
			: null;
	useEffect(() => {
		if (!from || !to || !pointsKey) return;
		setFocus({
			kind: "bounds",
			coordinates: [
				[from.longitude, from.latitude],
				[to.longitude, to.latitude],
			],
			key: `points-${pointsKey}`,
		});
	}, [pointsKey, from, to]);

	const walkPaths = useWalkPaths(active);
	const lines = useMemo(
		() => journeyLines(active, routes, colors.primary, walkPaths),
		[active, routes, colors.primary, walkPaths],
	);
	const focusJourney = (index: number) => {
		const coords = journeyBounds(results[index], routes);
		if (coords.length)
			setFocus({
				kind: "bounds",
				coordinates: coords,
				key: `journey-${searchKey}-${index}-${Date.now()}`,
			});
	};

	// Results in: show the best option.
	const hasResults = results.length > 0;
	// biome-ignore lint/correctness/useExhaustiveDependencies: once per search
	useEffect(() => {
		if (hasResults) focusJourney(0);
	}, [searchKey, hasResults]);

	const mapStops = useMemo<MapStop[]>(
		() =>
			active
				? journeyStops(active)
				: (allStops.data?.items ?? []).map((s) => ({
						id: s.id,
						latitude: s.latitude,
						longitude: s.longitude,
						name: s.name,
					})),
		[active, allStops.data],
	);

	const markers = useMemo<MapMarker[]>(
		() => [
			...(from
				? [
						{
							id: "from",
							kind: "origin" as const,
							latitude: from.latitude,
							longitude: from.longitude,
							label: t("journey.from"),
						},
					]
				: []),
			...(to
				? [
						{
							id: "to",
							kind: "destination" as const,
							latitude: to.latitude,
							longitude: to.longitude,
							label: t("journey.to"),
						},
					]
				: []),
		],
		[from, to, t],
	);

	const onStopPress = (stopId: number) => {
		const stop =
			mapStops.find((s) => s.id === stopId) ??
			allStops.data?.items.find((s) => s.id === stopId);
		if (stop)
			setPlace(picking, {
				latitude: stop.latitude,
				longitude: stop.longitude,
				label: stop.name,
			});
	};

	const onMapPress = (point: Coordinate) =>
		setPlace(picking, { ...point, label: t("journey.pointOnMap") });

	const column = isDesktop ? styles.column : null;

	return (
		<View style={styles.root}>
			<BusMap
				routes={lines}
				stops={mapStops}
				markers={markers}
				focus={focus}
				userLocation={device.location}
				onStopPress={onStopPress}
				onMapPress={onMapPress}
			/>

			{/* Where from / where to */}
			<View
				style={[styles.top, column, { top: insets.top + 10 }]}
				pointerEvents="box-none"
			>
				<View
					style={[
						styles.card,
						shadows.md,
						{ backgroundColor: colors.background },
					]}
				>
					<Pressable
						onPress={() => goBack()}
						hitSlop={10}
						accessibilityLabel={t("common.back")}
						style={styles.back}
					>
						<ChevronLeft size={24} color={colors.text} />
					</Pressable>
					<View style={{ flex: 1, gap: 6 }}>
						<PlaceRow
							field="from"
							place={from}
							active={picking === "from"}
							onPress={() => setPicking("from")}
							action={
								<Pressable
									onPress={useMine}
									hitSlop={10}
									accessibilityLabel={t("journey.useMyLocation")}
								>
									{device.status === "locating" ? (
										<ActivityIndicator size="small" color={colors.primary} />
									) : (
										<LocateFixed size={18} color={colors.primary} />
									)}
								</Pressable>
							}
						/>
						<PlaceRow
							field="to"
							place={to}
							active={picking === "to"}
							onPress={() => setPicking("to")}
						/>
					</View>
					<Pressable
						onPress={swap}
						hitSlop={10}
						accessibilityLabel={t("journey.swap")}
						style={styles.swap}
					>
						<ArrowUpDown size={20} color={colors.textMuted} />
					</Pressable>
				</View>

				<ScrollView
					horizontal
					showsHorizontalScrollIndicator={false}
					contentContainerStyle={styles.chips}
				>
					{DEPART_OPTIONS.map((m) => (
						<Chip
							key={`d${m}`}
							active={departIn === m}
							onPress={() => setDepartIn(m)}
							label={
								m === 0
									? t("journey.departNow")
									: m === 60
										? t("journey.departInHour")
										: t("journey.departIn", { count: m })
							}
						/>
					))}
					<Chip
						active={maxTransfers === 1}
						onPress={() => setMaxTransfers(maxTransfers === 1 ? 0 : 1)}
						label={
							maxTransfers === 1
								? t("journey.oneTransfer")
								: t("journey.direct")
						}
					/>
					{RADIUS_OPTIONS.map((r) => (
						<Chip
							key={`r${r}`}
							active={walkRadius === r}
							onPress={() => setWalkRadius(r)}
							label={t("journey.walkRadius", {
								distance:
									r < 1000
										? t("journey.meters", { count: r })
										: t("journey.kilometers", { value: r / 1000 }),
							})}
						/>
					))}
				</ScrollView>
			</View>

			{/* Results */}
			<View
				style={[
					styles.panel,
					shadows.lg,
					column,
					{ backgroundColor: colors.background },
				]}
			>
				{!from || !to ? (
					<View style={{ gap: 4 }}>
						<Text style={{ fontWeight: "800" }}>
							{picking === "from"
								? t("journey.chooseFrom")
								: t("journey.chooseTo")}
						</Text>
						<Text variant="muted">
							{t("journey.pickHint", {
								field:
									picking === "from"
										? t("journey.pickingFrom")
										: t("journey.pickingTo"),
							})}
						</Text>
					</View>
				) : journeys.isPending ? (
					<Loading label={t("journey.searching")} />
				) : journeys.isError ? (
					<EmptyState
						title={t("errors.loadFailed")}
						description={
							isApiError(journeys.error)
								? t(`journey.errors.${journeys.error.code}`, {
										defaultValue: errorMessage(
											journeys.error,
											t("errors.generic"),
										),
									})
								: errorMessage(journeys.error, t("errors.generic"))
						}
						action={
							<Button
								size="sm"
								variant="outline"
								label={t("common.retry")}
								onPress={() => journeys.refetch()}
							/>
						}
					/>
				) : results.length === 0 ? (
					<EmptyState
						title={t("journey.empty.title")}
						description={t(
							`journey.empty.${journeys.data?.emptyReason ?? "NO_SERVICE"}`,
							{ defaultValue: "" },
						)}
					/>
				) : showLegs && active ? (
					<LegsPanel journey={active} onBack={() => setShowLegs(false)} />
				) : (
					<View style={{ gap: 8, flexShrink: 1 }}>
						<View style={styles.panelHead}>
							<Text style={styles.panelTitle}>
								{t("journey.options", { count: results.length })}
							</Text>
							<Text variant="caption">
								{t("journey.updatedAt", {
									time: formatTime(journeys.data?.snapshotAtUtc),
								})}
							</Text>
							<Pressable
								onPress={() => journeys.refetch()}
								hitSlop={10}
								accessibilityLabel={t("common.retry")}
							>
								{journeys.isFetching ? (
									<ActivityIndicator size="small" color={colors.primary} />
								) : (
									<RefreshCw size={18} color={colors.textMuted} />
								)}
							</Pressable>
						</View>
						<ScrollView contentContainerStyle={{ gap: 8 }}>
							{results.map((j, i) => (
								<JourneyCard
									// biome-ignore lint/suspicious/noArrayIndexKey: options have no id; the order is the API's ranking
									key={i}
									journey={j}
									selected={i === selected}
									onPress={() => {
										if (i === selected) setShowLegs(true);
										else setSelected(i);
										focusJourney(i);
									}}
									onOpen={() => {
										setSelected(i);
										setShowLegs(true);
										focusJourney(i);
									}}
								/>
							))}
						</ScrollView>
					</View>
				)}
			</View>
		</View>
	);
}

// ─── Formatting ─────────────────────────────────────────────────────────────

function useJourneyFormat() {
	const { t } = useTranslation();
	return {
		duration: (seconds: number) => {
			const minutes = Math.max(1, Math.round(seconds / 60));
			return minutes < 60
				? t("journey.durationMinutes", { count: minutes })
				: t("journey.durationHours", {
						hours: Math.floor(minutes / 60),
						minutes: minutes % 60,
					});
		},
		distance: (meters: number) =>
			meters < 1000
				? t("journey.meters", { count: Math.round(meters) })
				: t("journey.kilometers", {
						value: (meters / 1000).toFixed(1).replace(".", ","),
					}),
	};
}

const TIME_SOURCE_TONES: Record<string, BadgeTone> = {
	GpsEstimate: "success",
	GpsAdjustedSchedule: "primary",
	Schedule: "neutral",
};

function TimeSourceBadge({ source }: { source: string }) {
	const { t } = useTranslation();
	if (!(source in TIME_SOURCE_TONES)) return null;
	return (
		<Badge
			label={t(`journey.timeSource.${source}`)}
			tone={TIME_SOURCE_TONES[source]}
		/>
	);
}

// ─── Pieces ─────────────────────────────────────────────────────────────────

function PlaceRow({
	field,
	place,
	active,
	onPress,
	action,
}: {
	field: Field;
	place: JourneyPlace | null;
	active: boolean;
	onPress: () => void;
	action?: React.ReactNode;
}) {
	const { t } = useTranslation();
	const { colors } = useTheme();
	return (
		<Pressable
			onPress={onPress}
			style={[
				styles.place,
				{
					borderColor: active ? colors.primary : colors.border,
					backgroundColor: active ? colors.primarySubtle : colors.surface,
				},
			]}
		>
			<View
				style={[
					styles.placeDot,
					{ backgroundColor: field === "from" ? "#16A34A" : "#DC2626" },
				]}
			/>
			<Text variant="caption" style={styles.placeLabel}>
				{field === "from" ? t("journey.from") : t("journey.to")}
			</Text>
			<Text
				numberOfLines={1}
				style={[styles.placeText, !place && { color: colors.textMuted }]}
			>
				{place?.label ??
					(field === "from" ? t("journey.chooseFrom") : t("journey.chooseTo"))}
			</Text>
			{action}
		</Pressable>
	);
}

function JourneyCard({
	journey,
	selected,
	onPress,
	onOpen,
}: {
	journey: JourneyOption;
	selected: boolean;
	onPress: () => void;
	onOpen: () => void;
}) {
	const { t } = useTranslation();
	const { colors } = useTheme();
	const fmt = useJourneyFormat();
	const routeLookup = useRouteLookup();
	const firstBus = journey.legs.find((l) => l.mode === "Bus");
	const live = isLiveJourney(journey);

	return (
		<Pressable
			onPress={onPress}
			style={[
				styles.journey,
				{
					borderColor: selected ? colors.primary : colors.border,
					backgroundColor: selected ? colors.primaryMuted : colors.background,
				},
			]}
		>
			<View style={styles.journeyHead}>
				<Text style={styles.journeyTimes}>
					{formatTime(journey.departureAtUtc)} →{" "}
					{formatTime(journey.arrivalAtUtc)}
				</Text>
				{live ? <TimeSourceBadge source="GpsEstimate" /> : null}
				<Text style={styles.journeyDuration}>
					{fmt.duration(journey.durationSeconds)}
				</Text>
			</View>

			<View style={styles.legChain}>
				{journey.legs
					.filter((l) => l.mode !== "Wait")
					.map((l, i, arr) => (
						// biome-ignore lint/suspicious/noArrayIndexKey: legs are in travel order
						<View key={i} style={styles.legChainItem}>
							{l.mode === "Bus" ? (
								<RouteBadge
									code={l.routeCode ?? "?"}
									color={l.routeId ? routeLookup.get(l.routeId)?.color : null}
									size="sm"
								/>
							) : (
								<Footprints size={16} color={colors.textMuted} />
							)}
							{i < arr.length - 1 ? (
								<ChevronRight size={14} color={colors.textMuted} />
							) : null}
						</View>
					))}
			</View>

			{firstBus?.fromStop ? (
				<Text variant="muted" numberOfLines={1} style={{ fontSize: 13 }}>
					{t("journey.boardAt", {
						time: formatTime(firstBus.departureAtUtc),
						stop: firstBus.fromStop.name,
					})}
				</Text>
			) : null}

			<View style={styles.journeyFoot}>
				<Text variant="caption" style={{ flex: 1 }}>
					{[
						t("journey.walkTotal", {
							distance: fmt.distance(journey.walkingDistanceMeters),
						}),
						journey.waitingSeconds > 0
							? t("journey.waitTotal", {
									duration: fmt.duration(journey.waitingSeconds),
								})
							: null,
						journey.transfers > 0
							? t("journey.transfers", { count: journey.transfers })
							: t("journey.noTransfer"),
					]
						.filter(Boolean)
						.join(" · ")}
				</Text>
				<Button
					size="sm"
					variant="ghost"
					label={t("common.details")}
					onPress={onOpen}
				/>
			</View>
		</Pressable>
	);
}

function LegsPanel({
	journey,
	onBack,
}: {
	journey: JourneyOption;
	onBack: () => void;
}) {
	const { t } = useTranslation();
	const { colors } = useTheme();
	const fmt = useJourneyFormat();
	return (
		<View style={{ gap: 8, flexShrink: 1 }}>
			<View style={styles.panelHead}>
				<Pressable onPress={onBack} hitSlop={10} style={styles.legsBack}>
					<ChevronLeft size={20} color={colors.primary} />
					<Text variant="primary" style={{ fontWeight: "700" }}>
						{t("journey.backToList")}
					</Text>
				</Pressable>
				<Text style={styles.journeyDuration}>
					{formatTime(journey.departureAtUtc)} →{" "}
					{formatTime(journey.arrivalAtUtc)}
				</Text>
			</View>
			<ScrollView contentContainerStyle={{ gap: 2 }}>
				{journey.legs.map((leg, i) => (
					// biome-ignore lint/suspicious/noArrayIndexKey: legs are in travel order
					<LegRow key={i} leg={leg} last={i === journey.legs.length - 1} />
				))}
				<Text variant="caption" style={{ marginTop: 8 }}>
					{t("journey.walkingNote")}
				</Text>
				<Text variant="caption">
					{t("journey.walkTotal", {
						distance: fmt.distance(journey.walkingDistanceMeters),
					})}
				</Text>
			</ScrollView>
		</View>
	);
}

function LegRow({ leg, last }: { leg: JourneyLeg; last: boolean }) {
	const { t } = useTranslation();
	const { colors } = useTheme();
	const fmt = useJourneyFormat();
	const routeLookup = useRouteLookup();
	const color =
		(leg.routeId && routeLookup.get(leg.routeId)?.color) || colors.primary;

	const icon =
		leg.mode === "Bus" ? (
			<Bus size={18} color={color} />
		) : leg.mode === "Wait" ? (
			<Clock size={18} color={colors.textMuted} />
		) : (
			<Footprints size={18} color={colors.textMuted} />
		);

	return (
		<View style={styles.leg}>
			<View style={styles.legRail}>
				{icon}
				{!last ? (
					<View
						style={[
							styles.legLine,
							{
								backgroundColor: leg.mode === "Bus" ? color : colors.border,
							},
						]}
					/>
				) : null}
			</View>
			<View style={styles.legBody}>
				<Text variant="caption">{formatTime(leg.departureAtUtc)}</Text>
				{leg.mode === "Walk" ? (
					<>
						<Text style={styles.legTitle}>
							{t("journey.legWalk", {
								distance: fmt.distance(leg.distanceMeters ?? 0),
								duration: fmt.duration(leg.durationSeconds),
							})}
						</Text>
						<Text variant="muted" numberOfLines={1}>
							{t("journey.legWalkTo", {
								place: leg.toStop?.name ?? t("journey.destination"),
							})}
						</Text>
					</>
				) : leg.mode === "Wait" ? (
					<Text style={styles.legTitle}>
						{t("journey.legWait", {
							duration: fmt.duration(leg.durationSeconds),
							stop: leg.fromStop?.name ?? leg.toStop?.name ?? "",
						})}
					</Text>
				) : (
					<>
						<View style={styles.busHead}>
							<RouteBadge code={leg.routeCode ?? "?"} color={color} size="sm" />
							<Text style={[styles.legTitle, { flex: 1 }]} numberOfLines={1}>
								{leg.routeName ?? ""}
							</Text>
							<TimeSourceBadge source={leg.timeSource} />
						</View>
						{leg.headsign ? (
							<Text variant="muted" numberOfLines={1}>
								{t("journey.towards", { headsign: leg.headsign })}
							</Text>
						) : null}
						<Text numberOfLines={2}>
							{t("journey.legBoard", {
								stop: leg.fromStop?.name ?? "",
								time: formatTime(leg.departureAtUtc),
							})}
						</Text>
						<Text numberOfLines={2}>
							{t("journey.legAlight", {
								stop: leg.toStop?.name ?? "",
								time: formatTime(leg.arrivalAtUtc),
							})}
						</Text>
						<View style={styles.busFoot}>
							<Text variant="caption" style={{ flex: 1 }}>
								{[
									fmt.duration(leg.durationSeconds),
									leg.fromSequence != null && leg.toSequence != null
										? t("journey.stopsCount", {
												count: leg.toSequence - leg.fromSequence,
											})
										: null,
								]
									.filter(Boolean)
									.join(" · ")}
							</Text>
							{leg.tripId ? (
								<Button
									size="sm"
									variant="outline"
									label={t("journey.viewTrip")}
									onPress={() => router.push(`/trip/${leg.tripId}`)}
								/>
							) : null}
						</View>
					</>
				)}
			</View>
		</View>
	);
}

function Chip({
	active,
	onPress,
	label,
}: {
	active: boolean;
	onPress: () => void;
	label: string;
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
			<Text style={styles.chipText}>{label}</Text>
		</Pressable>
	);
}

const styles = StyleSheet.create({
	root: { flex: 1 },
	top: { position: "absolute", left: 12, right: 12, gap: 8 },
	column: { right: undefined, width: 420 },
	card: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		borderRadius: 18,
		padding: 10,
	},
	back: { padding: 2 },
	swap: { padding: 4 },
	place: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		borderWidth: 1,
		borderRadius: 12,
		paddingHorizontal: 10,
		paddingVertical: 8,
	},
	placeDot: { width: 10, height: 10, borderRadius: 5 },
	placeLabel: { width: 28 },
	placeText: { flex: 1, fontWeight: "700" },
	chips: { gap: 8, paddingRight: 12 },
	chip: {
		paddingHorizontal: 12,
		paddingVertical: 6,
		borderRadius: 999,
		borderWidth: 1,
	},
	chipText: { fontSize: 13, fontWeight: "700" },
	panel: {
		position: "absolute",
		left: 12,
		right: 12,
		bottom: 12,
		borderRadius: 18,
		padding: 16,
		maxHeight: "48%",
	},
	panelHead: { flexDirection: "row", alignItems: "center", gap: 10 },
	panelTitle: { flex: 1, fontSize: 17, fontWeight: "800" },
	journey: { borderWidth: 1, borderRadius: 14, padding: 12, gap: 6 },
	journeyHead: { flexDirection: "row", alignItems: "center", gap: 8 },
	journeyTimes: { flex: 1, fontSize: 16, fontWeight: "800" },
	journeyDuration: { fontWeight: "800" },
	legChain: {
		flexDirection: "row",
		alignItems: "center",
		flexWrap: "wrap",
		gap: 4,
	},
	legChainItem: { flexDirection: "row", alignItems: "center", gap: 4 },
	journeyFoot: { flexDirection: "row", alignItems: "center", gap: 8 },
	legsBack: { flex: 1, flexDirection: "row", alignItems: "center", gap: 2 },
	leg: { flexDirection: "row", gap: 10 },
	legRail: { alignItems: "center", width: 22, paddingTop: 2 },
	legLine: { flex: 1, width: 3, borderRadius: 2, marginTop: 4 },
	legBody: { flex: 1, gap: 2, paddingBottom: 12 },
	legTitle: { fontWeight: "700" },
	busHead: { flexDirection: "row", alignItems: "center", gap: 8 },
	busFoot: { flexDirection: "row", alignItems: "center", gap: 8, marginTop: 4 },
});
