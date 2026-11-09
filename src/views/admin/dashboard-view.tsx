import { router } from "expo-router";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import { useOperationsSnapshot } from "@/api/queries/admin.queries";
import { formatTime } from "@/common/format/time";
import Screen from "@/components/layout/screen";
import BusMap from "@/components/map/bus-map";
import { FRESHNESS_COLORS } from "@/components/map/map.utils";
import QueryState from "@/components/query-state";
import AlertCard from "@/components/transit/alert-card";
import Card from "@/components/ui/card";
import Segmented from "@/components/ui/segmented";
import Text from "@/components/ui/text";
import { useAllRouteDetails } from "@/features/network/network.hooks";
import { useTheme } from "@/hooks/contexts/theme.context";
import useResponsive from "@/hooks/responsive.hook";

/** The control room: live counts, every bus on the map, active alerts. */
export default function DashboardView() {
	const { t } = useTranslation();
	const { colors } = useTheme();
	const { isWide } = useResponsive();
	const [routeId, setRouteId] = useState("");
	const snapshot = useOperationsSnapshot(
		routeId ? { routeId: Number(routeId) } : {},
	);
	const routes = useAllRouteDetails();

	const lines = useMemo(
		() =>
			routes
				.filter((r) => !routeId || r.id === Number(routeId))
				.flatMap((r) =>
					r.patterns.slice(0, 1).map((p) => ({
						id: p.id,
						color: r.color,
						coordinates: p.geometry.coordinates,
						dimmed: true,
					})),
				),
		[routes, routeId],
	);

	return (
		<Screen
			title={t("nav.dashboard")}
			subtitle={
				snapshot.data
					? t("admin.updatedAt", {
							time: formatTime(snapshot.data.generatedAtUtc),
						})
					: undefined
			}
			onRefresh={() => snapshot.refetch()}
			refreshing={snapshot.isRefetching}
			wide
		>
			<Segmented
				scrollable
				value={routeId}
				onChange={setRouteId}
				options={[
					{ value: "", label: t("map.allRoutes") },
					...routes.map((r) => ({
						value: String(r.id),
						label: `${r.code} · ${r.name}`,
					})),
				]}
			/>
			<QueryState query={snapshot}>
				{(data) => (
					<>
						<View style={styles.counts}>
							<Count
								label={t("admin.counts.inProgress")}
								value={data.counts.inProgress}
								color={colors.success}
							/>
							<Count
								label={t("admin.counts.paused")}
								value={data.counts.paused}
								color={colors.warning}
							/>
							<Count
								label={t("admin.counts.stale")}
								value={data.counts.staleVehicles}
								color={FRESHNESS_COLORS.Stale}
							/>
							<Count
								label={t("admin.counts.offline")}
								value={data.counts.offlineVehicles}
								color={FRESHNESS_COLORS.Offline}
							/>
						</View>
						<View style={[styles.body, isWide && styles.bodyWide]}>
							<View
								style={[
									styles.map,
									isWide && styles.mapWide,
									{ borderColor: colors.border },
								]}
							>
								<BusMap
									routes={lines}
									vehicles={data.vehicles.map((v) => ({
										id: v.vehicleId,
										latitude: v.latitude,
										longitude: v.longitude,
										headingDegrees: v.headingDegrees,
										freshness: v.freshness,
										label: `#${v.vehicleId}`,
									}))}
									focus={
										data.vehicles.length
											? {
													kind: "bounds",
													coordinates: data.vehicles.map((v) => [
														v.longitude,
														v.latitude,
													]),
													key: `dash-${routeId}`,
												}
											: null
									}
									onVehiclePress={(id) => {
										const v = data.vehicles.find((x) => x.vehicleId === id);
										if (v) router.push(`/admin/trip/${v.tripId}`);
									}}
								/>
							</View>
							<View style={[styles.side, isWide && styles.sideWide]}>
								<Text style={styles.section}>{t("admin.activeAlerts")}</Text>
								{data.activeAlerts.length ? (
									data.activeAlerts.map((a) => (
										<AlertCard
											key={a.id}
											alert={a}
											onPress={() => router.push("/admin/manage/alerts")}
										/>
									))
								) : (
									<Text variant="muted">{t("alerts.none")}</Text>
								)}
							</View>
						</View>
					</>
				)}
			</QueryState>
		</Screen>
	);
}

function Count({
	label,
	value,
	color,
}: {
	label: string;
	value: number;
	color: string;
}) {
	return (
		<Card style={styles.count}>
			<Text style={[styles.countValue, { color }]}>{value}</Text>
			<Text variant="caption" numberOfLines={1}>
				{label}
			</Text>
		</Card>
	);
}

const styles = StyleSheet.create({
	counts: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
	count: { flexGrow: 1, flexBasis: 140, gap: 2 },
	countValue: { fontSize: 28, fontWeight: "800" },
	body: { gap: 14 },
	bodyWide: { flexDirection: "row", alignItems: "flex-start" },
	map: {
		height: 340,
		borderRadius: 16,
		overflow: "hidden",
		borderWidth: StyleSheet.hairlineWidth,
	},
	mapWide: { flex: 2, height: 520 },
	side: { gap: 10 },
	sideWide: { flex: 1 },
	section: { fontSize: 16, fontWeight: "800" },
});
