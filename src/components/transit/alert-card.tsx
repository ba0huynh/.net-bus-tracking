import { router } from "expo-router";
import { Info, OctagonAlert, TriangleAlert } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import type { ServiceAlert } from "@/api/types";
import { formatDateTime } from "@/common/format/time";
import RouteBadge from "@/components/route-badge";
import StatusBadge from "@/components/status-badge";
import Card from "@/components/ui/card";
import Text from "@/components/ui/text";
import { useRouteLookup } from "@/features/network/network.hooks";
import { useTheme } from "@/hooks/contexts/theme.context";

/** A service alert: severity, text, when, and what it affects. */
export default function AlertCard({
	alert,
	showStatus,
	onPress,
}: {
	alert: ServiceAlert;
	showStatus?: boolean;
	onPress?: () => void;
}) {
	const { t } = useTranslation();
	const { colors } = useTheme();
	const routes = useRouteLookup();
	const route = alert.routeId ? routes.get(alert.routeId) : undefined;
	const Icon =
		alert.severity === "Critical"
			? OctagonAlert
			: alert.severity === "Warning"
				? TriangleAlert
				: Info;
	const tint =
		alert.severity === "Critical"
			? colors.danger
			: alert.severity === "Warning"
				? "#F59E0B"
				: colors.primary;

	const open =
		onPress ??
		(alert.routeId
			? () => router.push(`/route/${alert.routeId}`)
			: alert.stopId
				? () => router.push(`/stop/${alert.stopId}`)
				: undefined);

	return (
		<Card onPress={open} style={[styles.card, { borderLeftColor: tint }]}>
			<View style={styles.head}>
				<Icon size={20} color={tint} />
				<Text style={styles.title} numberOfLines={2}>
					{alert.title}
				</Text>
				{showStatus ? <StatusBadge status={alert.status} /> : null}
			</View>
			<Text variant="muted" style={styles.body}>
				{alert.body}
			</Text>
			<View style={styles.meta}>
				{route ? (
					<RouteBadge code={route.code} color={route.color} size="sm" />
				) : null}
				{alert.stopId ? (
					<Text variant="caption">
						{t("alerts.stop", { id: alert.stopId })}
					</Text>
				) : null}
				{alert.tripId ? (
					<Text variant="caption">
						{t("alerts.trip", { id: alert.tripId })}
					</Text>
				) : null}
				<Text variant="caption">
					{formatDateTime(alert.startsAtUtc)}
					{alert.endsAtUtc ? ` → ${formatDateTime(alert.endsAtUtc)}` : ""}
				</Text>
			</View>
		</Card>
	);
}

const styles = StyleSheet.create({
	card: { borderLeftWidth: 4, gap: 6 },
	head: { flexDirection: "row", alignItems: "center", gap: 8 },
	title: { flex: 1, fontSize: 15, fontWeight: "800" },
	body: { fontSize: 14 },
	meta: {
		flexDirection: "row",
		alignItems: "center",
		flexWrap: "wrap",
		gap: 8,
	},
});
