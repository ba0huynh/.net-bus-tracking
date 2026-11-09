import { Plus } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { useCurrentTrip, useIncidents } from "@/api/queries/driver.queries";
import { formatDateTime } from "@/common/format/time";
import Screen from "@/components/layout/screen";
import QueryState, { EmptyState } from "@/components/query-state";
import StatusBadge from "@/components/status-badge";
import Button from "@/components/ui/button";
import Card from "@/components/ui/card";
import Text from "@/components/ui/text";
import IncidentForm from "./incident-form";

/** Incidents this driver reported, and a way to report one. */
export default function IncidentsView() {
	const { t } = useTranslation();
	const incidents = useIncidents();
	const current = useCurrentTrip();
	const [open, setOpen] = useState(false);
	return (
		<Screen
			title={t("nav.incidents")}
			onRefresh={() => incidents.refetch()}
			refreshing={incidents.isRefetching}
			right={
				<Button
					size="sm"
					icon={<Plus size={16} color="#fff" />}
					label={t("incidents.new")}
					onPress={() => setOpen(true)}
				/>
			}
		>
			<QueryState
				query={incidents}
				isEmpty={(d) => d.items.length === 0}
				empty={<EmptyState title={t("incidents.none")} />}
			>
				{(data) => (
					<View style={{ gap: 10 }}>
						{data.items.map((i) => (
							<Card key={i.id} style={{ gap: 6 }}>
								<View
									style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
								>
									<Text style={{ flex: 1, fontWeight: "800" }}>
										{t(`incidents.categories.${i.category}`, {
											defaultValue: i.category,
										})}
									</Text>
									<StatusBadge status={i.impact} />
								</View>
								<Text variant="muted" style={{ fontSize: 14 }}>
									{i.description}
								</Text>
								<Text variant="caption">
									{formatDateTime(i.occurredAtUtc)}
									{i.tripId ? ` · ${t("arrivals.trip", { id: i.tripId })}` : ""}
								</Text>
							</Card>
						))}
					</View>
				)}
			</QueryState>
			<IncidentForm
				visible={open}
				onClose={() => setOpen(false)}
				tripId={current.data?.id}
			/>
		</Screen>
	);
}
