import {
	Copy,
	DollarSign,
	MapPin,
	StickyNote,
	Trash2,
	Users,
	Zap,
} from "lucide-react-native";
import { useState } from "react";
import { StyleSheet, TouchableOpacity } from "react-native";
import CalendarDatePicker from "@/components/calendar-date-picker";
import FormField from "@/components/form-field";
import RecurrenceSelectSection from "@/components/recurrence-select-section";
import DateTimePicker from "@/components/ui/DateTimePicker";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import {
	dayOf,
	fromFormRule,
	timeOf,
	toDate,
	toFormRule,
} from "@/features/job-ai/job-ai.dates";
import type {
	JobAiDraftPlace,
	JobAiDraftShift,
} from "@/features/job-ai/job-ai.type";
import { canBeUrgent, useUrgentWindowHours } from "@/features/shift/urgent";
import { useTheme } from "@/hooks/contexts/theme.context";
import usePlatform from "@/hooks/platform.hook";
import useTranslate from "@/hooks/translate.hook";
import useExamplePlaceholder from "./example-placeholder.hook";
import ShiftPlaceModal from "./shift-place-modal";

/** A pay field takes digits only and shows them with thousands separators. */
const digitsOf = (value: string) => value.replace(/[^0-9]/g, "");

/**
 * One draft shift, editable the way the shift form edits one: its day, hours,
 * pay (and an upper pay for a range), headcount, note, whether workers need
 * approval, how it repeats and which places it is at. Labels are the shift
 * form's own.
 */
export default function ShiftEditCard({
	shift,
	index,
	places,
	onChange,
	onRemove,
	onDuplicate,
}: {
	shift: JobAiDraftShift;
	index: number;
	places: JobAiDraftPlace[];
	onChange: (patch: Partial<JobAiDraftShift>) => void;
	onRemove: () => void;
	onDuplicate: () => void;
}) {
	const { colors } = useTheme();
	const { t } = useTranslate("view:shiftCreate.");
	const example = useExamplePlaceholder();
	const { isIOS } = usePlatform();
	const [pickingPlaces, setPickingPlaces] = useState(false);
	const urgentWindowHours = useUrgentWindowHours();

	const date = toDate(shift.date);
	const placeSummary =
		shift.placeIds.length === 0
			? t("place.allPlaces")
			: shift.placeIds
					.map((id) => {
						const place = places.find((p) => p.id === id);
						return place?.name || place?.address;
					})
					.filter(Boolean)
					.join(", ");

	return (
		<View
			surface="background"
			style={[
				styles.card,
				{ borderColor: colors.border, borderLeftColor: colors.primary },
			]}
		>
			<View surface="transparent" style={styles.header}>
				<Text variant="subheading" style={styles.title}>
					{t("shift.item", { number: index + 1 })}
				</Text>
				<View surface="transparent" style={styles.actions}>
					<TouchableOpacity
						onPress={onDuplicate}
						hitSlop={8}
						accessibilityLabel={t("duplicateShift")}
						style={styles.action}
						activeOpacity={0.6}
					>
						<Copy size={16} color={colors.textMuted} />
					</TouchableOpacity>
					<TouchableOpacity
						onPress={onRemove}
						hitSlop={8}
						accessibilityLabel={t("removeShift")}
						style={styles.action}
						activeOpacity={0.6}
					>
						<Trash2 size={16} color={colors.danger} />
					</TouchableOpacity>
				</View>
			</View>

			<FormField label={t("date.label")}>
				{/* Android's own date dialog is already a month grid; iOS would
            otherwise get a spinner, which hides the weekday. */}
				{isIOS ? (
					<CalendarDatePicker
						value={date}
						onChange={(d) => onChange({ date: dayOf(d) })}
					/>
				) : (
					<DateTimePicker
						mode="date"
						value={date}
						onChange={(d) => onChange({ date: dayOf(d) })}
					/>
				)}
			</FormField>

			<View surface="transparent" style={styles.row}>
				<View surface="transparent" style={styles.half}>
					<FormField label={t("startTime.label")}>
						<DateTimePicker
							mode="time"
							value={toDate(shift.date, shift.startTime)}
							onChange={(d) => onChange({ startTime: timeOf(d) })}
						/>
					</FormField>
				</View>
				<View surface="transparent" style={styles.half}>
					<FormField label={t("endTime.label")}>
						<DateTimePicker
							mode="time"
							value={toDate(shift.date, shift.endTime)}
							onChange={(d) => onChange({ endTime: timeOf(d) })}
						/>
					</FormField>
				</View>
			</View>

			<View surface="transparent" style={styles.row}>
				<View surface="transparent" style={styles.half}>
					<FormField label={t("paymentAmount.label")}>
						<Input
							leftIcon={<DollarSign size={16} color={colors.textMuted} />}
							placeholder={example(t("paymentAmount.placeholder"))}
							value={
								shift.paymentAmount
									? shift.paymentAmount.toLocaleString("vi-VN")
									: ""
							}
							keyboardType="numeric"
							onChangeText={(v) =>
								onChange({
									paymentAmount: digitsOf(v) ? Number(digitsOf(v)) : null,
								})
							}
						/>
					</FormField>
				</View>
				<View surface="transparent" style={styles.half}>
					<FormField label={t("maxPaymentAmount.label")}>
						<Input
							leftIcon={<DollarSign size={16} color={colors.textMuted} />}
							placeholder={example(t("maxPaymentAmount.placeholder"))}
							value={
								shift.maxPaymentAmount
									? shift.maxPaymentAmount.toLocaleString("vi-VN")
									: ""
							}
							keyboardType="numeric"
							onChangeText={(v) =>
								onChange({
									maxPaymentAmount: digitsOf(v) ? Number(digitsOf(v)) : null,
								})
							}
						/>
					</FormField>
				</View>
			</View>

			<FormField label={t("numberOfWorkers.label")}>
				<Input
					leftIcon={<Users size={16} color={colors.textMuted} />}
					placeholder={example(t("numberOfWorkers.placeholder"))}
					value={shift.numberOfWorkers?.toString() ?? ""}
					keyboardType="numeric"
					onChangeText={(v) =>
						onChange({
							numberOfWorkers: digitsOf(v) ? Number(digitsOf(v)) : null,
						})
					}
				/>
			</FormField>

			{/* This shift's own: what workers should know about it. */}
			<FormField label={t("notes.label")}>
				<Input
					leftIcon={<StickyNote size={16} color={colors.textMuted} />}
					value={shift.notes ?? ""}
					onChangeText={(notes) => onChange({ notes: notes || null })}
					placeholder={example(t("notes.placeholder"))}
					textarea={3}
					maxRows={8}
					maxLength={1000}
				/>
			</FormField>

			<View
				surface="transparent"
				style={[styles.switchRow, { borderTopColor: colors.border }]}
			>
				<View surface="transparent" style={styles.switchText}>
					<Text style={styles.switchLabel}>{t("approvalRequired.label")}</Text>
					<Text style={[styles.switchHint, { color: colors.textMuted }]}>
						{t("approvalRequired.description")}
					</Text>
				</View>
				<Switch
					checked={shift.approvalRequired}
					onCheckedChange={(approvalRequired) => onChange({ approvalRequired })}
				/>
			</View>

			{/* Only offered where it would stick — a one-off shift starting soon. */}
			{(shift.isUrgent ||
				canBeUrgent({
					startTime: new Date(`${shift.date}T${shift.startTime}:00`),
					endTime: new Date(`${shift.date}T${shift.endTime}:00`),
					recurring: !!shift.recurrenceRule,
					windowHours: urgentWindowHours,
				})) && (
				<View
					surface="transparent"
					style={[styles.switchRow, { borderTopColor: colors.border }]}
				>
					<View surface="transparent" style={styles.switchText}>
						<View surface="transparent" style={styles.urgentTitle}>
							<Zap size={14} color={colors.danger} />
							<Text style={styles.switchLabel}>{t("isUrgent.label")}</Text>
						</View>
						<Text style={[styles.switchHint, { color: colors.textMuted }]}>
							{t("isUrgent.description")}
						</Text>
					</View>
					<Switch
						checked={shift.isUrgent}
						onCheckedChange={(isUrgent) =>
							onChange(
								isUrgent ? { isUrgent, recurrenceRule: null } : { isUrgent },
							)
						}
					/>
				</View>
			)}

			<RecurrenceSelectSection
				initialValue={
					shift.recurrenceRule ? toFormRule(shift.recurrenceRule) : undefined
				}
				date={date}
				onSave={(rule) => onChange({ recurrenceRule: fromFormRule(rule) })}
				onDelete={() => onChange({ recurrenceRule: null })}
			/>

			{places.length > 1 && (
				<>
					<TouchableOpacity
						style={styles.placeRow}
						onPress={() => setPickingPlaces(true)}
						activeOpacity={0.7}
						hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
					>
						<MapPin
							size={18}
							color={
								shift.placeIds.length > 0 ? colors.primary : colors.textMuted
							}
						/>
						<Text
							style={[
								styles.placeText,
								{
									color:
										shift.placeIds.length > 0 ? colors.text : colors.textMuted,
								},
							]}
							numberOfLines={2}
						>
							{placeSummary}
						</Text>
					</TouchableOpacity>
					<ShiftPlaceModal
						visible={pickingPlaces}
						onClose={() => setPickingPlaces(false)}
						places={places}
						selectedIds={shift.placeIds}
						onChange={(placeIds) => onChange({ placeIds })}
					/>
				</>
			)}
		</View>
	);
}

const styles = StyleSheet.create({
	card: {
		borderWidth: 1,
		borderLeftWidth: 4,
		borderRadius: 14,
		padding: 14,
		gap: 12,
	},
	header: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
	},
	title: { fontSize: 16, fontWeight: "700" },
	actions: { flexDirection: "row", gap: 4 },
	action: { padding: 6 },
	row: { flexDirection: "row", gap: 10 },
	half: { flex: 1 },
	switchRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		paddingTop: 12,
		borderTopWidth: StyleSheet.hairlineWidth,
	},
	switchText: { flex: 1, gap: 2 },
	urgentTitle: { flexDirection: "row", alignItems: "center", gap: 6 },
	switchLabel: { fontSize: 14, fontWeight: "600" },
	switchHint: { fontSize: 12, lineHeight: 17 },
	placeRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 10,
		paddingVertical: 4,
	},
	placeText: { flex: 1, fontSize: 14 },
});
