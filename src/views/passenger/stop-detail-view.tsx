import { router } from "expo-router";
import { Accessibility, Navigation } from "lucide-react-native";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import { usePublicAlerts, useStop } from "@/api/queries/public.queries";
import Screen from "@/components/layout/screen";
import BusMap from "@/components/map/bus-map";
import QueryState from "@/components/query-state";
import AlertCard from "@/components/transit/alert-card";
import ArrivalsList from "@/components/transit/arrivals-list";
import FavoriteButton from "@/components/transit/favorite-button";
import Badge from "@/components/ui/badge";
import Button from "@/components/ui/button";
import Card from "@/components/ui/card";
import Text from "@/components/ui/text";
import { useTheme } from "@/hooks/contexts/theme.context";

export default function StopDetailView({ stopId }: { stopId: number }) {
	const { t } = useTranslation();
	const { colors } = useTheme();
	const stop = useStop(stopId);
	const alerts = usePublicAlerts();
	const stopAlerts = (alerts.data?.items ?? []).filter(
		(a) => a.stopId === stopId,
	);
	const s = stop.data;

	const mapStops = useMemo(
		() =>
			s
				? [
						{
							id: s.id,
							latitude: s.latitude,
							longitude: s.longitude,
							name: s.name,
							selected: true,
						},
					]
				: [],
		[s],
	);
	const focus = useMemo(
		() =>
			s
				? {
						kind: "center" as const,
						center: { latitude: s.latitude, longitude: s.longitude },
						zoom: 16,
					}
				: null,
		[s],
	);

	return (
		<Screen
			back
			title={s?.name ?? t("stops.stop")}
			subtitle={s ? [s.code, s.address].filter(Boolean).join(" · ") : undefined}
			right={<FavoriteButton kind="Stop" id={stopId} />}
			onRefresh={() => stop.refetch()}
		>
			<QueryState query={stop}>
				{(data) => (
					<>
						<View style={styles.badges}>
							{data.isAccessible ? (
								<View style={styles.accessible}>
									<Accessibility size={16} color={colors.primary} />
									<Text variant="primary" style={{ fontSize: 13 }}>
										{t("stops.accessible")}
									</Text>
								</View>
							) : null}
							{data.status !== "Active" ? (
								<Badge label={data.status} tone="warning" />
							) : null}
						</View>
						<View style={[styles.map, { borderColor: colors.border }]}>
							<BusMap stops={mapStops} focus={focus} labelMinZoom={12} />
						</View>
						<Button
							icon={<Navigation size={18} color="#fff" />}
							label={t("journey.goHere")}
							onPress={() =>
								router.push({
									pathname: "/journey",
									params: {
										toLat: String(data.latitude),
										toLon: String(data.longitude),
										toName: data.name,
									},
								})
							}
						/>
					</>
				)}
			</QueryState>

			{stopAlerts.map((a) => (
				<AlertCard key={a.id} alert={a} onPress={() => {}} />
			))}

			<Card>
				<Text variant="subheading" style={styles.section}>
					{t("arrivals.title")}
				</Text>
				<ArrivalsList stopId={stopId} />
			</Card>
		</Screen>
	);
}

const styles = StyleSheet.create({
	badges: { flexDirection: "row", gap: 8, alignItems: "center" },
	accessible: { flexDirection: "row", alignItems: "center", gap: 6 },
	map: {
		height: 200,
		borderRadius: 16,
		overflow: "hidden",
		borderWidth: StyleSheet.hairlineWidth,
	},
	section: { fontWeight: "800", marginBottom: 4 },
});
