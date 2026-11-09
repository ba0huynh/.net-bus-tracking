import { useTranslation } from "react-i18next";
import { View } from "react-native";
import {
	useAcceptAssignment,
	useAssignments,
} from "@/api/queries/driver.queries";
import { formatDateTime, formatTime } from "@/common/format/time";
import Screen from "@/components/layout/screen";
import QueryState, { EmptyState } from "@/components/query-state";
import StatusBadge from "@/components/status-badge";
import Button from "@/components/ui/button";
import Card from "@/components/ui/card";
import Text from "@/components/ui/text";

/** Trips assigned to this driver; accepting confirms, it does not start. */
export default function AssignmentsView() {
	const { t } = useTranslation();
	const assignments = useAssignments();
	const accept = useAcceptAssignment();
	return (
		<Screen
			title={t("nav.assignments")}
			onRefresh={() => assignments.refetch()}
			refreshing={assignments.isRefetching}
		>
			<QueryState
				query={assignments}
				isEmpty={(d) => d.items.length === 0}
				empty={<EmptyState title={t("driver.noAssignments")} />}
			>
				{(data) => (
					<View style={{ gap: 10 }}>
						{data.items.map((a) => (
							<Card key={a.id} style={{ gap: 8 }}>
								<View
									style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
								>
									<Text style={{ flex: 1, fontSize: 16, fontWeight: "800" }}>
										{t("arrivals.trip", { id: a.tripId })}
									</Text>
									<StatusBadge status={a.status} />
								</View>
								<Text variant="muted" style={{ fontSize: 14 }}>
									{formatDateTime(a.startsAtUtc)} → {formatTime(a.endsAtUtc)}
								</Text>
								<Text variant="caption">
									{t("driver.vehicle", { id: a.vehicleId })}
								</Text>
								{a.status === "Assigned" ? (
									<Button
										size="sm"
										label={t("driver.accept")}
										loading={accept.isPending && accept.variables === a.id}
										onPress={() => accept.mutate(a.id)}
									/>
								) : null}
							</Card>
						))}
					</View>
				)}
			</QueryState>
		</Screen>
	);
}
