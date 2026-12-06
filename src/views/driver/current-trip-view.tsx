import { router } from "expo-router";
import {
	CircleCheck,
	Pause,
	Play,
	Radio,
	SkipForward,
	Square,
	TriangleAlert,
} from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import {
	type TripAction,
	useAcceptAssignment,
	useCurrentTrip,
	useStopEvent,
	useTripAction,
} from "@/api/queries/driver.queries";
import { useRoute, useRouteVehicles } from "@/api/queries/public.queries";
import type { TripDetail } from "@/api/types";
import { formatServiceSeconds, formatTime } from "@/common/format/time";
import Screen from "@/components/layout/screen";
import BusMap from "@/components/map/bus-map";
import useConfirm from "@/components/modals/use-confirm";
import usePrompt from "@/components/modals/use-prompt";
import QueryState, { EmptyState } from "@/components/query-state";
import RouteBadge from "@/components/route-badge";
import StatusBadge from "@/components/status-badge";
import StopTimeline from "@/components/transit/stop-timeline";
import TripLocationCard from "@/components/transit/trip-location-card";
import Button from "@/components/ui/button";
import Card from "@/components/ui/card";
import Text from "@/components/ui/text";
import { useGpsPublisher } from "@/features/driver/gps-publisher.store";
import { stopsOfRoute } from "@/features/network/network.hooks";
import { useTripLiveUpdates } from "@/features/realtime/tracking-hub";
import { useTheme } from "@/hooks/contexts/theme.context";
import IncidentForm from "./incident-form";

/**
 * The driver's console for the trip in hand: run it through its states
 * (Ready → InProgress ⇄ Paused → Completed), mark each stop, share GPS while
 * it runs, report a problem.
 */
export default function CurrentTripView() {
	const { t } = useTranslation();
	const trip = useCurrentTrip();
	return (
		<Screen
			title={t("nav.currentTrip")}
			onRefresh={() => trip.refetch()}
			refreshing={trip.isRefetching}
		>
			<QueryState
				query={trip}
				isEmpty={(d) => d === null}
				empty={
					<EmptyState
						title={t("driver.noTrip")}
						description={t("driver.noTripHint")}
						action={
							<Button
								variant="outline"
								label={t("nav.assignments")}
								onPress={() => router.push("/driver/assignments")}
							/>
						}
					/>
				}
			>
				{(data) => (data ? <TripConsole trip={data} /> : null)}
			</QueryState>
		</Screen>
	);
}

function TripConsole({ trip }: { trip: TripDetail }) {
	const { t } = useTranslation();
	const { colors } = useTheme();
	const route = useRoute(trip.routeId);
	const vehicles = useRouteVehicles(trip.routeId);
	const action = useTripAction();
	const accept = useAcceptAssignment();
	const stopEvent = useStopEvent();
	const gps = useGpsPublisher();
	const { confirm, confirmElement } = useConfirm();
	const { prompt, promptElement } = usePrompt();
	const [incidentOpen, setIncidentOpen] = useState(false);
	useTripLiveUpdates(trip.id);

	const color = route.data?.color ?? colors.primary;
	const pattern = route.data?.patterns.find(
		(p) => p.id === trip.routePatternId,
	);
	const direction = trip.direction ?? pattern?.direction;
	const stops = useMemo(() => stopsOfRoute(route.data), [route.data]);
	const ordered = [...trip.stopTimesSnapshot].sort(
		(a, b) => a.sequence - b.sequence,
	);
	const next = ordered.find((s) => s.stopId === trip.nextStopId);
	const running = trip.status === "InProgress";
	// The API only runs a trip whose assignment is Accepted and whose time
	// window is open; accepting also moves a Planned trip to Ready.
	const assignment = trip.assignment;
	const needsAccept = assignment?.status === "Assigned";
	const notStarted =
		trip.status === "Ready" ||
		trip.status === "Planned" ||
		trip.status === "Scheduled";
	const now = Date.now();
	const outsideWindow =
		!!assignment &&
		(now < Date.parse(assignment.startsAtUtc) ||
			now >= Date.parse(assignment.endsAtUtc));
	const position = vehicles.data?.vehicles.find((v) => v.tripId === trip.id);

	// GPS follows the trip: on while it runs or is paused, off otherwise.
	useEffect(() => {
		const sharing = trip.status === "InProgress" || trip.status === "Paused";
		if (sharing) void useGpsPublisher.getState().start(trip.id);
		else if (useGpsPublisher.getState().tripId === trip.id)
			useGpsPublisher.getState().stop();
	}, [trip.id, trip.status]);

	const run = async (kind: TripAction) => {
		if (kind === "pause") {
			const reason = await prompt({
				title: t("driver.pauseTitle"),
				placeholder: t("driver.pausePlaceholder"),
				required: true,
			});
			if (!reason) return;
			action.mutate({ trip, action: kind, reason });
			return;
		}
		if (kind === "complete") {
			confirm({
				title: t("driver.completeTitle"),
				description: t("driver.completeHint"),
				onConfirm: () => action.mutate({ trip, action: kind }),
			});
			return;
		}
		action.mutate({ trip, action: kind });
	};

	const skip = async () => {
		if (!next) return;
		const reason = await prompt({
			title: t("driver.skipTitle", {
				name: stops.get(next.stopId)?.name ?? "",
			}),
			placeholder: t("driver.skipPlaceholder"),
			required: true,
			variant: "destructive",
		});
		if (reason) {
			stopEvent.mutate({
				trip,
				stopId: next.stopId,
				stopSequence: next.sequence,
				skipReason: reason,
			});
		}
	};

	return (
		<>
			<Card style={styles.summary}>
				{route.data ? (
					<RouteBadge code={route.data.code} color={color} size="lg" />
				) : null}
				<View style={{ flex: 1, gap: 4 }}>
					<Text style={styles.headsign}>{trip.publicHeadsign}</Text>
					{direction ? (
						<Text variant="caption">
							{t(`trip.direction.${direction}`, { defaultValue: direction })}
						</Text>
					) : null}
					<Text variant="muted" style={{ fontSize: 14 }}>
						{trip.vehicle
							? `${trip.vehicle.publicLabel} · ${trip.vehicle.plateNumber ?? trip.vehicle.fleetNumber}`
							: t("trip.noVehicle")}
					</Text>
					<Text variant="caption">
						{t("trip.plannedStart", {
							time: formatTime(trip.plannedStartAtUtc),
						})}
						{trip.startedAtUtc
							? ` · ${t("driver.startedAt", { time: formatTime(trip.startedAtUtc) })}`
							: ""}
					</Text>
				</View>
				<StatusBadge status={trip.status} />
			</Card>

			{/* Trip state machine */}
			<View style={styles.actions}>
				{notStarted && needsAccept && assignment ? (
					<Button
						style={styles.flex}
						size="lg"
						icon={<CircleCheck size={20} color="#fff" />}
						label={t("driver.accept")}
						loading={accept.isPending}
						onPress={() => accept.mutate(assignment.id)}
					/>
				) : notStarted ? (
					<Button
						style={styles.flex}
						size="lg"
						icon={<Play size={20} color="#fff" />}
						label={t("driver.start")}
						loading={action.isPending}
						disabled={trip.status !== "Ready" || outsideWindow}
						onPress={() => run("start")}
					/>
				) : null}
				{trip.status === "InProgress" ? (
					<Button
						style={styles.flex}
						variant="secondary"
						icon={<Pause size={20} color={colors.text} />}
						label={t("driver.pause")}
						loading={action.isPending && action.variables?.action === "pause"}
						onPress={() => run("pause")}
					/>
				) : null}
				{trip.status === "Paused" ? (
					<Button
						style={styles.flex}
						icon={<Play size={20} color="#fff" />}
						label={t("driver.resume")}
						loading={action.isPending}
						onPress={() => run("resume")}
					/>
				) : null}
				{trip.status === "InProgress" || trip.status === "Paused" ? (
					<Button
						style={styles.flex}
						variant="destructive"
						icon={<Square size={18} color="#fff" />}
						label={t("driver.complete")}
						disabled={action.isPending || route.isLoading}
						onPress={() => run("complete")}
					/>
				) : null}
			</View>

			{notStarted && needsAccept ? (
				<Text variant="muted">{t("driver.acceptToStart")}</Text>
			) : notStarted && outsideWindow && assignment ? (
				<Text variant="muted">
					{t("driver.windowHint", {
						from: formatTime(assignment.startsAtUtc),
						to: formatTime(assignment.endsAtUtc),
					})}
				</Text>
			) : null}

			<TripLocationCard location={trip.location} />

			{/* Next stop */}
			{next && (running || trip.status === "Paused") ? (
				<Card style={{ gap: 10 }}>
					<Text variant="caption">{t("driver.nextStop")}</Text>
					<View style={styles.nextRow}>
						<Text style={styles.nextName} numberOfLines={2}>
							{next.sequence}.{" "}
							{stops.get(next.stopId)?.name ?? `#${next.stopId}`}
						</Text>
						<Text style={styles.nextTime}>
							{formatServiceSeconds(next.arrivalSeconds)}
						</Text>
					</View>
					<View style={styles.actions}>
						<Button
							style={styles.flex}
							icon={<CircleCheck size={18} color="#fff" />}
							label={t("driver.arrive")}
							disabled={!running}
							loading={stopEvent.isPending && !stopEvent.variables?.skipReason}
							onPress={() =>
								stopEvent.mutate({
									trip,
									stopId: next.stopId,
									stopSequence: next.sequence,
								})
							}
						/>
						<Button
							style={styles.flex}
							variant="outline"
							icon={<SkipForward size={18} color={colors.text} />}
							label={t("driver.skip")}
							disabled={!running}
							onPress={skip}
						/>
					</View>
					{!running ? (
						<Text variant="caption">{t("driver.resumeToMark")}</Text>
					) : null}
				</Card>
			) : null}

			{/* GPS sharing */}
			<Card style={styles.gps}>
				<Radio
					size={22}
					color={
						gps.status === "sharing"
							? colors.success
							: gps.status === "denied" || gps.status === "error"
								? colors.danger
								: colors.textMuted
					}
				/>
				<View style={{ flex: 1, gap: 2 }}>
					<Text style={{ fontWeight: "800" }}>{t(`gps.${gps.status}`)}</Text>
					<Text variant="caption">
						{gps.lastError
							? gps.lastError
							: gps.lastAck
								? t("gps.lastSent", {
										time: formatTime(gps.lastAck.receivedAtUtc),
										count: gps.sentCount,
									})
								: t("gps.hint")}
					</Text>
				</View>
				{gps.lastAck && !gps.lastAck.isUsableForEta ? (
					<StatusBadge status="Stale" />
				) : null}
			</Card>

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
						selected: s.id === trip.nextStopId,
					}))}
					userLocation={gps.position}
					vehicles={
						position
							? [
									{
										id: position.vehicleId,
										latitude: position.latitude,
										longitude: position.longitude,
										freshness: position.freshness,
										color,
										label: trip.vehicle?.publicLabel,
									},
								]
							: []
					}
					focus={
						pattern
							? {
									kind: "bounds",
									coordinates: pattern.geometry.coordinates,
									key: `driver-${pattern.id}`,
								}
							: null
					}
				/>
			</View>

			<Card>
				<Text
					variant="subheading"
					style={{ fontWeight: "800", marginBottom: 8 }}
				>
					{t("trip.stops")}
				</Text>
				<StopTimeline
					stopTimes={trip.stopTimesSnapshot}
					stops={stops}
					nextStopId={trip.nextStopId}
					color={color}
					onStopPress={() => {}}
				/>
			</Card>

			<Button
				variant="outline"
				icon={<TriangleAlert size={18} color={colors.warning} />}
				label={t("incidents.report")}
				onPress={() => setIncidentOpen(true)}
			/>
			<IncidentForm
				visible={incidentOpen}
				onClose={() => setIncidentOpen(false)}
				tripId={trip.id}
			/>
			{confirmElement}
			{promptElement}
		</>
	);
}

const styles = StyleSheet.create({
	summary: { flexDirection: "row", alignItems: "center", gap: 14 },
	headsign: { fontSize: 18, fontWeight: "800" },
	actions: { flexDirection: "row", gap: 10 },
	flex: { flex: 1 },
	nextRow: { flexDirection: "row", alignItems: "center", gap: 10 },
	nextName: { flex: 1, fontSize: 20, fontWeight: "800" },
	nextTime: { fontSize: 18, fontWeight: "800", fontVariant: ["tabular-nums"] },
	gps: { flexDirection: "row", alignItems: "center", gap: 12 },
	map: {
		height: 260,
		borderRadius: 16,
		overflow: "hidden",
		borderWidth: StyleSheet.hairlineWidth,
	},
});
