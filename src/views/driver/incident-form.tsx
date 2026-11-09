import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { useReportIncident } from "@/api/queries/driver.queries";
import type { Impact, IncidentCategory } from "@/api/types";
import FormField from "@/components/form-field";
import FormSheet from "@/components/form-sheet";
import Button from "@/components/ui/button";
import Input from "@/components/ui/input";
import Segmented from "@/components/ui/segmented";
import Select from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import Text from "@/components/ui/text";

const CATEGORIES: IncidentCategory[] = [
	"MechanicalIssue",
	"Accident",
	"Traffic",
	"Passenger",
	"Other",
];

/** POST /api/v1/driver/incidents, optionally tied to the current trip. */
export default function IncidentForm({
	visible,
	onClose,
	tripId,
}: {
	visible: boolean;
	onClose: () => void;
	tripId?: number | null;
}) {
	const { t } = useTranslation();
	const report = useReportIncident();
	const [category, setCategory] = useState<IncidentCategory>("MechanicalIssue");
	const [impact, setImpact] = useState<Impact>("Medium");
	const [description, setDescription] = useState("");
	const [attachTrip, setAttachTrip] = useState(true);

	const submit = () => {
		if (!description.trim()) return;
		report.mutate(
			{
				category,
				impact,
				description: description.trim(),
				tripId: tripId && attachTrip ? tripId : null,
			},
			{
				onSuccess: () => {
					setDescription("");
					onClose();
				},
			},
		);
	};

	return (
		<FormSheet
			visible={visible}
			onClose={onClose}
			title={t("incidents.report")}
			footer={
				<Button
					style={{ flex: 1 }}
					label={t("incidents.send")}
					loading={report.isPending}
					disabled={!description.trim()}
					onPress={submit}
				/>
			}
		>
				<FormField label={t("incidents.category")}>
					<Select
						value={category}
						onChange={(v) => v && setCategory(v)}
						title={t("incidents.category")}
						options={CATEGORIES.map((c) => ({
							value: c,
							label: t(`incidents.categories.${c}`, { defaultValue: c }),
						}))}
					/>
				</FormField>
				<FormField label={t("incidents.impact")}>
					<Segmented
						value={impact}
						onChange={setImpact}
						options={(["Low", "Medium", "High"] as const).map((v) => ({
							value: v,
							label: t(`status.${v}`),
						}))}
					/>
				</FormField>
				<FormField label={t("incidents.description")} required>
					<Input
						value={description}
						onChangeText={setDescription}
						textarea={4}
						placeholder={t("incidents.descriptionPlaceholder")}
					/>
				</FormField>
				{tripId ? (
					<View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
						<Text style={{ flex: 1 }}>{t("incidents.attachTrip", { id: tripId })}</Text>
						<Switch checked={attachTrip} onCheckedChange={setAttachTrip} />
					</View>
				) : null}
		</FormSheet>
	);
}
