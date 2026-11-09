import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { useTripHistory } from "@/api/queries/driver.queries";
import {
	formatDate,
	formatTime,
	shiftDate,
	todayIso,
} from "@/common/format/time";
import DateStepper from "@/components/date-stepper";
import Screen from "@/components/layout/screen";
import QueryState, { EmptyState } from "@/components/query-state";
import RouteBadge from "@/components/route-badge";
import StatusBadge from "@/components/status-badge";
import ListRow from "@/components/ui/list-row";
import { useRouteLookup } from "@/features/network/network.hooks";

/** The driver's past trips (GET /driver/trips/history). */
export default function HistoryView() {
	const { t } = useTranslation();
	const [fromDate, setFrom] = useState(shiftDate(todayIso(), -30));
	const [toDate, setTo] = useState(todayIso());
	const history = useTripHistory({ fromDate, toDate, page: 1, pageSize: 100 });
	const routes = useRouteLookup();

	return (
		<Screen
			title={t("nav.history")}
			onRefresh={() => history.refetch()}
			refreshing={history.isRefetching}
		>
			<View style={{ flexDirection: "row", gap: 8 }}>
				<View style={{ flex: 1 }}>
					<DateStepper
						value={fromDate}
						onChange={setFrom}
						label={t("common.from")}
					/>
				</View>
				<View style={{ flex: 1 }}>
					<DateStepper value={toDate} onChange={setTo} label={t("common.to")} />
				</View>
			</View>
			<QueryState
				query={history}
				isEmpty={(d) => d.items.length === 0}
				empty={<EmptyState title={t("driver.noHistory")} />}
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
									title={trip.publicHeadsign}
									subtitle={`${formatDate(trip.serviceDate)} · ${formatTime(trip.plannedStartAtUtc)} · ${trip.vehicle?.publicLabel ?? ""}`}
									right={<StatusBadge status={trip.status} />}
								/>
							);
						})}
					</View>
				)}
			</QueryState>
		</Screen>
	);
}
