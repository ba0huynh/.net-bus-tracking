import { useTranslation } from "react-i18next";
import { View } from "react-native";
import {
	useAcceptAssignment,
	useAcceptShift,
	useAssignments,
	useDriverShifts,
} from "@/api/queries/driver.queries";
import { useRoutes } from "@/api/queries/public.queries";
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
	const shifts = useDriverShifts();
	const routes = useRoutes({ pageSize: 100 });
	const accept = useAcceptAssignment();
	const acceptShift = useAcceptShift();
	const routeById = new Map((routes.data?.items ?? []).map((r) => [r.id, r]));

	return (
		<Screen
			title={t("nav.assignments")}
			onRefresh={() => {
				void assignments.refetch();
				void shifts.refetch();
			}}
			refreshing={assignments.isRefetching || shifts.isRefetching}
		>
			{shifts.data?.length ? (
				<View style={{ gap: 10, marginBottom: 16 }}>
					<Text variant="subheading" style={{ fontWeight: "800" }}>
						{t("driver.shiftsTitle")}
					</Text>
					{shifts.data.map((shift) => {
						const route = routeById.get(shift.routeId);
						const hasPending = shift.assignments.some(
							(a) => a.status === "Assigned",
						);
						return (
							<Card key={shift.id} style={{ gap: 8 }}>
								<View
									style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
								>
									<Text style={{ flex: 1, fontSize: 16, fontWeight: "800" }}>
										{t("driver.shiftLabel", {
											id: shift.id,
											count: shift.assignments.length,
										})}
									</Text>
									<StatusBadge
										status={hasPending ? "Assigned" : "Accepted"}
									/>
								</View>
								<Text variant="muted" style={{ fontSize: 14 }}>
									{route ? `${route.code} · ${route.name}` : `Tuyến #${shift.routeId}`} · {shift.serviceDate}
								</Text>
								<Text variant="caption">
									{t("driver.vehicle", { id: shift.vehicleId })}
								</Text>
								{hasPending ? (
									<Button
										size="sm"
										label={t("driver.acceptShift")}
										loading={
											acceptShift.isPending && acceptShift.variables === shift.id
										}
										onPress={() => acceptShift.mutate(shift.id)}
									/>
								) : null}
							</Card>
						);
					})}
				</View>
			) : null}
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
