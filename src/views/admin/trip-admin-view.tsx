import dayjs from "dayjs";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import {
	useAdminList,
	useAdminTrip,
	useAssignTrip,
	useTripCommand,
	useUnassignTrip,
} from "@/api/queries/admin.queries";
import { useRoute } from "@/api/queries/public.queries";
import type { Driver, Impact, TripDetail, Vehicle } from "@/api/types";
import {
	formatDateTime,
	formatTime,
	localInputToUtc,
	utcToLocalInput,
} from "@/common/format/time";
import FormField from "@/components/form-field";
import Screen from "@/components/layout/screen";
import useConfirm from "@/components/modals/use-confirm";
import QueryState from "@/components/query-state";
import RouteBadge from "@/components/route-badge";
import StatusBadge from "@/components/status-badge";
import StopTimeline from "@/components/transit/stop-timeline";
import Button from "@/components/ui/button";
import Card from "@/components/ui/card";
import Input from "@/components/ui/input";
import Segmented from "@/components/ui/segmented";
import Select from "@/components/ui/select";
import Text from "@/components/ui/text";
import { stopsOfRoute } from "@/features/network/network.hooks";
import { useTripLiveUpdates } from "@/features/realtime/tracking-hub";
import { useTheme } from "@/hooks/contexts/theme.context";

/** One trip for the control room: who drives it, and overrides. */
export default function TripAdminView({ tripId }: { tripId: number }) {
	const { t } = useTranslation();
	const trip = useAdminTrip(tripId);
	useTripLiveUpdates(tripId);
	return (
		<Screen
			back="/admin/trips"
			title={t("trip.title")}
			subtitle={`#${tripId}`}
			onRefresh={() => trip.refetch()}
		>
			<QueryState query={trip}>
				{(data) => <TripAdmin trip={data} />}
			</QueryState>
		</Screen>
	);
}

function TripAdmin({ trip }: { trip: TripDetail }) {
	const { t } = useTranslation();
	const { colors } = useTheme();
	const route = useRoute(trip.routeId);
	const stops = useMemo(() => stopsOfRoute(route.data), [route.data]);
	const closed = trip.status === "Completed" || trip.status === "Cancelled";

	return (
		<>
			<Card style={styles.summary}>
				{route.data ? (
					<RouteBadge
						code={route.data.code}
						color={route.data.color}
						size="lg"
					/>
				) : null}
				<View style={{ flex: 1, gap: 4 }}>
					<Text style={styles.headsign}>{trip.publicHeadsign}</Text>
					<Text variant="muted" style={{ fontSize: 14 }}>
						{formatDateTime(trip.plannedStartAtUtc)} · v{trip.version}
					</Text>
					<Text variant="caption">
						{trip.startedAtUtc
							? t("driver.startedAt", { time: formatTime(trip.startedAtUtc) })
							: ""}
						{trip.endedAtUtc
							? ` · ${t("admin.endedAt", { time: formatTime(trip.endedAtUtc) })}`
							: ""}
					</Text>
				</View>
				<StatusBadge status={trip.status} />
			</Card>

			<AssignmentCard trip={trip} disabled={closed} />
			{!closed ? <CommandCard trip={trip} /> : null}

			<Card>
				<Text style={styles.section}>{t("trip.stops")}</Text>
				<StopTimeline
					stopTimes={trip.stopTimesSnapshot}
					stops={stops}
					nextStopId={trip.nextStopId}
					color={route.data?.color ?? colors.primary}
				/>
			</Card>
		</>
	);
}

/** POST / DELETE /admin/trips/{id}/assignments. */
function AssignmentCard({
	trip,
	disabled,
}: {
	trip: TripDetail;
	disabled: boolean;
}) {
	const { t } = useTranslation();
	const drivers = useAdminList<Driver>("drivers", {
		status: "Active",
		page: 1,
		pageSize: 100,
	});
	const vehicles = useAdminList<Vehicle>("vehicles", {
		page: 1,
		pageSize: 100,
	});
	const assign = useAssignTrip();
	const unassign = useUnassignTrip();
	const { confirm, confirmElement } = useConfirm();
	const a = trip.assignment;

	const [driverId, setDriverId] = useState<string | null>(
		a?.driverUserId ?? null,
	);
	const [vehicleId, setVehicleId] = useState<number | null>(
		a?.vehicleId ?? trip.vehicle?.id ?? null,
	);
	const [startsAt, setStartsAt] = useState(
		utcToLocalInput(a?.startsAtUtc ?? trip.plannedStartAtUtc),
	);
	const [endsAt, setEndsAt] = useState(
		utcToLocalInput(
			a?.endsAtUtc ??
				dayjs(trip.plannedStartAtUtc).add(2, "hour").toISOString(),
		),
	);

	const driverName = (id: string) =>
		drivers.data?.items.find((d) => d.userId === id)?.displayName ??
		id.slice(0, 8);

	const submit = () => {
		const startsAtUtc = localInputToUtc(startsAt);
		const endsAtUtc = localInputToUtc(endsAt);
		if (!driverId || !vehicleId || !startsAtUtc || !endsAtUtc) return;
		assign.mutate({
			id: trip.id,
			body: {
				driverUserId: driverId,
				vehicleId,
				startsAtUtc,
				endsAtUtc,
				expectedVersion: trip.version,
			},
		});
	};

	return (
		<Card style={{ gap: 12 }}>
			<Text style={styles.section}>{t("admin.assignment")}</Text>
			{a ? (
				<View style={styles.assigned}>
					<View style={{ flex: 1 }}>
						<Text style={{ fontWeight: "700" }}>
							{driverName(a.driverUserId)}
						</Text>
						<Text variant="caption">
							{t("driver.vehicle", { id: a.vehicleId })} ·{" "}
							{formatTime(a.startsAtUtc)}–{formatTime(a.endsAtUtc)}
						</Text>
					</View>
					<StatusBadge status={a.status} />
				</View>
			) : (
				<Text variant="muted">{t("admin.unassignedHint")}</Text>
			)}

			{!disabled ? (
				<>
					<FormField label={t("admin.driver")}>
						<Select
							value={driverId}
							onChange={setDriverId}
							options={(drivers.data?.items ?? []).map((d) => ({
								value: d.userId,
								label: d.displayName,
								description: d.employeeCode,
							}))}
						/>
					</FormField>
					<FormField label={t("admin.vehicle")}>
						<Select
							value={vehicleId}
							onChange={setVehicleId}
							options={(vehicles.data?.items ?? []).map((v) => ({
								value: v.id,
								label: `${v.fleetNumber} · ${v.publicLabel}`,
								description: t(`status.${v.status}`, {
									defaultValue: v.status,
								}),
							}))}
						/>
					</FormField>
					<View style={styles.row}>
						<View style={{ flex: 1 }}>
							<FormField label={t("fields.startsAt")}>
								<Input
									value={startsAt}
									onChangeText={setStartsAt}
									placeholder="YYYY-MM-DD HH:mm"
								/>
							</FormField>
						</View>
						<View style={{ flex: 1 }}>
							<FormField label={t("fields.endsAt")}>
								<Input
									value={endsAt}
									onChangeText={setEndsAt}
									placeholder="YYYY-MM-DD HH:mm"
								/>
							</FormField>
						</View>
					</View>
					<View style={styles.row}>
						<Button
							style={{ flex: 1 }}
							label={a ? t("admin.reassign") : t("admin.assign")}
							loading={assign.isPending}
							disabled={!driverId || !vehicleId}
							onPress={submit}
						/>
						{a ? (
							<Button
								style={{ flex: 1 }}
								variant="outline"
								label={t("admin.unassign")}
								loading={unassign.isPending}
								onPress={() =>
									confirm({
										title: t("admin.unassignTitle"),
										variant: "destructive",
										onConfirm: () => unassign.mutate(trip.id),
									})
								}
							/>
						) : null}
					</View>
				</>
			) : null}
			{confirmElement}
		</Card>
	);
}

/** POST /admin/trips/{id}/commands — audited override with a reason. */
function CommandCard({ trip }: { trip: TripDetail }) {
	const { t } = useTranslation();
	const command = useTripCommand();
	const [reason, setReason] = useState("");
	const [impact, setImpact] = useState<Impact>("High");
	return (
		<Card style={{ gap: 12 }}>
			<Text style={styles.section}>{t("admin.cancelTrip")}</Text>
			<Text variant="caption">{t("admin.cancelHint")}</Text>
			<FormField label={t("admin.reason")} required>
				<Input
					value={reason}
					onChangeText={setReason}
					placeholder={t("admin.reasonPlaceholder")}
				/>
			</FormField>
			<FormField label={t("incidents.impact")}>
				<Segmented
					value={impact}
					onChange={setImpact}
					options={(["Low", "Medium", "High"] as const).map((v) => ({
						value: v,
						label: t(`status.${v}`),
					}))}
				/>
			</FormField>
			<Button
				variant="destructive"
				label={t("admin.cancelTrip")}
				disabled={!reason.trim()}
				loading={command.isPending}
				onPress={() =>
					command.mutate({
						id: trip.id,
						body: {
							command: "Cancel",
							reason: reason.trim(),
							impact,
							expectedVersion: trip.version,
						},
					})
				}
			/>
		</Card>
	);
}

const styles = StyleSheet.create({
	summary: { flexDirection: "row", alignItems: "center", gap: 14 },
	headsign: { fontSize: 18, fontWeight: "800" },
	section: { fontSize: 16, fontWeight: "800" },
	assigned: { flexDirection: "row", alignItems: "center", gap: 10 },
	row: { flexDirection: "row", gap: 10 },
});
