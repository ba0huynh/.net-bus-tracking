import { router } from "expo-router";
import { Sparkles } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import Toast from "react-native-toast-message";
import { useAdminTrips, useGenerateTrips } from "@/api/queries/admin.queries";
import { formatTime, todayIso } from "@/common/format/time";
import DateStepper from "@/components/date-stepper";
import Screen from "@/components/layout/screen";
import QueryState, { EmptyState } from "@/components/query-state";
import RouteBadge from "@/components/route-badge";
import StatusBadge from "@/components/status-badge";
import Button from "@/components/ui/button";
import ListRow from "@/components/ui/list-row";
import Segmented from "@/components/ui/segmented";
import { useRouteLookup } from "@/features/network/network.hooks";

const STATUSES = [
	"Scheduled",
	"Ready",
	"InProgress",
	"Paused",
	"Completed",
	"Cancelled",
];

/** The day's trips, filtered by route and status; generate them from plans. */
export default function TripsView() {
	const { t } = useTranslation();
	const [serviceDate, setDate] = useState(todayIso());
	const [routeId, setRouteId] = useState("");
	const [status, setStatus] = useState("");
	const routes = useRouteLookup();
	const trips = useAdminTrips({
		serviceDate,
		routeId: routeId ? Number(routeId) : undefined,
		status: status || undefined,
		page: 1,
		pageSize: 100,
	});
	const generate = useGenerateTrips();

	return (
		<Screen
			title={t("nav.trips")}
			onRefresh={() => trips.refetch()}
			refreshing={trips.isRefetching}
			right={
				<Button
					size="sm"
					variant="secondary"
					icon={<Sparkles size={16} />}
					label={t("admin.generate")}
					loading={generate.isPending}
					onPress={() =>
						generate.mutate(serviceDate, {
							onSuccess: (r) =>
								Toast.show({
									type: "success",
									text1: t("admin.generated", {
										created: r.createdCount,
										existing: r.existingCount,
									}),
								}),
						})
					}
				/>
			}
		>
			<DateStepper
				value={serviceDate}
				onChange={setDate}
				label={t("routes.serviceDate")}
			/>
			<Segmented
				scrollable
				value={routeId}
				onChange={setRouteId}
				options={[
					{ value: "", label: t("map.allRoutes") },
					...[...routes.values()].map((r) => ({
						value: String(r.id),
						label: r.code,
					})),
				]}
			/>
			<Segmented
				scrollable
				value={status}
				onChange={setStatus}
				options={[
					{ value: "", label: t("common.all") },
					...STATUSES.map((s) => ({ value: s, label: t(`status.${s}`) })),
				]}
			/>
			<QueryState
				query={trips}
				isEmpty={(d) => d.items.length === 0}
				empty={
					<EmptyState
						title={t("admin.noTrips")}
						description={t("admin.noTripsHint")}
					/>
				}
			>
				{(data) => (
					<View>
						{data.items.map((trip) => {
							const route = routes.get(trip.routeId);
							return (
								<ListRow
									key={trip.id}
									left={
										<RouteBadge
											code={route?.code ?? "?"}
											color={route?.color}
										/>
									}
									title={`${formatTime(trip.plannedStartAtUtc)} · ${trip.publicHeadsign}`}
									subtitle={`#${trip.id} · ${trip.vehicle?.publicLabel ?? t("admin.noVehicle")}`}
									right={<StatusBadge status={trip.status} />}
									onPress={() => router.push(`/admin/trip/${trip.id}`)}
								/>
							);
						})}
					</View>
				)}
			</QueryState>
		</Screen>
	);
}
