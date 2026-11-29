import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { usePublicAlerts } from "@/api/queries/public.queries";
import Screen from "@/components/layout/screen";
import QueryState, { EmptyState } from "@/components/query-state";
import { RequireSignIn } from "@/components/screens/access-gates";
import AlertCard from "@/components/transit/alert-card";
import { useSession } from "@/features/auth/session";

/** Published service alerts (GET /api/v1/alerts). */
export default function AlertsView() {
	const { t } = useTranslation();
	const { isSignedIn } = useSession();

	if (isSignedIn) return <AlertsContent />;

	return (
		<Screen title={t("nav.alerts")} subtitle={t("alerts.subtitle")}>
			<RequireSignIn message={t("alerts.signInHint")}>{null}</RequireSignIn>
		</Screen>
	);
}

function AlertsContent() {
	const { t } = useTranslation();
	const alerts = usePublicAlerts();
	return (
		<Screen
			title={t("nav.alerts")}
			subtitle={t("alerts.subtitle")}
			onRefresh={() => alerts.refetch()}
			refreshing={alerts.isRefetching}
		>
			<QueryState
				query={alerts}
				isEmpty={(d) => d.items.length === 0}
				empty={
					<EmptyState
						title={t("alerts.none")}
						description={t("alerts.noneHint")}
					/>
				}
			>
				{(data) => (
					<View style={{ gap: 10 }}>
						{data.items.map((a) => (
							<AlertCard key={a.id} alert={a} />
						))}
					</View>
				)}
			</QueryState>
		</Screen>
	);
}
