import { Download } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Platform, Share, StyleSheet, View } from "react-native";
import Toast from "react-native-toast-message";
import { errorMessage } from "@/api/client";
import { alertsApi } from "@/api/endpoints/alerts";
import { useReport } from "@/api/queries/admin.queries";
import type { ReportKind } from "@/api/types";
import { shiftDate, todayIso } from "@/common/format/time";
import DateStepper from "@/components/date-stepper";
import Screen from "@/components/layout/screen";
import QueryState from "@/components/query-state";
import Button from "@/components/ui/button";
import Card from "@/components/ui/card";
import Segmented from "@/components/ui/segmented";
import Text from "@/components/ui/text";
import { useRouteLookup } from "@/features/network/network.hooks";

const KINDS: ReportKind[] = ["on-time", "trips", "gps-coverage"];

/** Reports for a date range, and the same data as CSV. */
export default function ReportsView() {
	const { t } = useTranslation();
	const [fromDate, setFrom] = useState(shiftDate(todayIso(), -7));
	const [toDate, setTo] = useState(todayIso());
	const [routeId, setRouteId] = useState("");
	const [exporting, setExporting] = useState(false);
	const routes = useRouteLookup();
	const params = {
		fromDate,
		toDate,
		routeId: routeId ? Number(routeId) : undefined,
	};

	const exportCsv = async () => {
		setExporting(true);
		try {
			const csv = await alertsApi.exportReport({ ...params, report: "trips" });
			const name = `trips_${fromDate}_${toDate}.csv`;
			if (Platform.OS === "web") {
				const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
				const a = document.createElement("a");
				a.href = url;
				a.download = name;
				a.click();
				URL.revokeObjectURL(url);
			} else {
				await Share.share({ title: name, message: csv });
			}
		} catch (error) {
			Toast.show({
				type: "error",
				text1: t("errors.actionFailed"),
				text2: errorMessage(error, ""),
			});
		} finally {
			setExporting(false);
		}
	};

	return (
		<Screen
			back="/admin/manage"
			title={t("admin.reports.title")}
			right={
				<Button
					size="sm"
					variant="secondary"
					icon={<Download size={16} />}
					label={t("admin.reports.export")}
					loading={exporting}
					onPress={exportCsv}
				/>
			}
		>
			<View style={styles.row}>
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
			{KINDS.map((kind) => (
				<ReportCard key={kind} kind={kind} params={params} />
			))}
		</Screen>
	);
}

function ReportCard({
	kind,
	params,
}: {
	kind: ReportKind;
	params: { fromDate: string; toDate: string; routeId?: number };
}) {
	const { t } = useTranslation();
	const report = useReport(kind, params);
	return (
		<Card style={{ gap: 10 }}>
			<Text style={styles.title}>{t(`admin.reports.${kind}`)}</Text>
			<QueryState query={report}>
				{(data) => (
					<View style={styles.metrics}>
						{data.metrics.map((m) => (
							<View key={m.name} style={styles.metric}>
								<Text style={styles.value}>
									{m.value.toLocaleString()}
									<Text variant="muted" style={{ fontSize: 13 }}>
										{" "}
										{m.unit}
									</Text>
								</Text>
								<Text variant="caption">
									{t(`admin.metrics.${m.name}`, { defaultValue: m.name })}
								</Text>
							</View>
						))}
					</View>
				)}
			</QueryState>
		</Card>
	);
}

const styles = StyleSheet.create({
	row: { flexDirection: "row", gap: 8 },
	title: { fontSize: 16, fontWeight: "800" },
	metrics: { flexDirection: "row", flexWrap: "wrap", gap: 16 },
	metric: { minWidth: 120, gap: 2 },
	value: { fontSize: 24, fontWeight: "800" },
});
