import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import {
	adminCapabilities,
	useAdminPublish,
	useAdminSave,
	useEndAlert,
	useReplacePatternStops,
	useReplaceStopTimes,
} from "@/api/queries/admin.queries";
import FormField from "@/components/form-field";
import FormSheet from "@/components/form-sheet";
import StatusBadge from "@/components/status-badge";
import Button from "@/components/ui/button";
import Input from "@/components/ui/input";
import Select from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import Text from "@/components/ui/text";
import {
	type FormValues,
	fromFormValues,
	toFormValues,
} from "@/features/admin/form-values";
import type { FieldDef, ResourceConfig } from "@/features/admin/resources";
import { useTheme } from "@/hooks/contexts/theme.context";
import { RoleEditor, UserEditor } from "./identity-editors";

// biome-ignore lint/suspicious/noExplicitAny: items of any admin resource
type Item = any;

/**
 * Create / edit any admin resource from its field list, plus the actions the
 * API offers on it: publish, end (alerts), replace stops (patterns) or stop
 * times (trip plans). Users and roles get their own editors; audit logs are
 * shown read-only.
 */
export default function ResourceForm({
	config,
	item,
	visible,
	onClose,
}: {
	config: ResourceConfig;
	/** null: create a new one. */
	item: Item | null;
	visible: boolean;
	onClose: () => void;
}) {
	const { t } = useTranslation();
	const caps = adminCapabilities(config.resource);
	const save = useAdminSave(config.resource);
	const publish = useAdminPublish(config.resource);
	const endAlert = useEndAlert();
	const [values, setValues] = useState<FormValues>(() =>
		toFormValues(config.fields, item),
	);
	const [errors, setErrors] = useState<Record<string, string>>({});
	const [endReason, setEndReason] = useState("");

	// biome-ignore lint/correctness/useExhaustiveDependencies: reset when another item is opened
	useEffect(() => {
		if (visible) {
			setValues(toFormValues(config.fields, item));
			setErrors({});
			setEndReason("");
		}
	}, [visible, item]);

	const title = item
		? config.titleOf(item)
		: t("admin.newItem", { name: t(config.title) });

	if (
		config.resource === "users" ||
		config.resource === "roles" ||
		config.resource === "auditLogs"
	) {
		return (
			<FormSheet visible={visible} onClose={onClose} title={title}>
				{item && config.resource === "users" ? (
					<UserEditor user={item} />
				) : null}
				{item && config.resource === "roles" ? (
					<RoleEditor role={item} />
				) : null}
				{item && config.resource === "auditLogs" ? (
					<JsonBlock value={item} />
				) : null}
			</FormSheet>
		);
	}

	const id = item ? config.idOf(item) : undefined;
	const status = item ? config.statusOf?.(item) : undefined;
	const readOnly = item ? !caps.canEdit : !caps.canCreate;

	const submit = () => {
		const { body, errors: found } = fromFormValues(config.fields, values, item);
		setErrors(found);
		if (Object.keys(found).length) return;
		if (item && Object.keys(body).length === 0) return onClose();
		save.mutate({ id, body }, { onSuccess: onClose });
	};

	return (
		<FormSheet
			visible={visible}
			onClose={onClose}
			title={title}
			footer={
				<>
					{!readOnly ? (
						<Button
							style={styles.grow}
							label={t("common.save")}
							loading={save.isPending}
							onPress={submit}
						/>
					) : null}
					{item &&
					caps.canPublish &&
					status !== "Published" &&
					status !== "Ended" ? (
						<Button
							style={styles.grow}
							variant="secondary"
							label={t("admin.publish")}
							loading={publish.isPending}
							onPress={() => publish.mutate(Number(id), { onSuccess: onClose })}
						/>
					) : null}
				</>
			}
		>
			{status ? (
				<View style={styles.statusRow}>
					<Text variant="caption">{t("fields.status")}</Text>
					<StatusBadge status={status} />
				</View>
			) : null}

			{config.fields
				.filter((f) => !(item && f.createOnly))
				.map((f) => (
					<FieldInput
						key={f.key}
						field={f}
						value={values[f.key]}
						error={errors[f.key] ? t(`validation.${errors[f.key]}`) : undefined}
						disabled={readOnly}
						onChange={(v) => setValues((prev) => ({ ...prev, [f.key]: v }))}
					/>
				))}

			{item && config.resource === "patterns" ? (
				<PatternStopsEditor pattern={item} />
			) : null}
			{item && config.resource === "tripPlans" ? (
				<StopTimesEditor plan={item} />
			) : null}

			{item && config.resource === "alerts" && status === "Published" ? (
				<View style={styles.danger}>
					<FormField label={t("admin.endAlertReason")} required>
						<Input
							value={endReason}
							onChangeText={setEndReason}
							placeholder={t("admin.endAlertPlaceholder")}
						/>
					</FormField>
					<Button
						variant="destructive"
						label={t("admin.endAlert")}
						disabled={!endReason.trim()}
						loading={endAlert.isPending}
						onPress={() =>
							endAlert.mutate(
								{ id: Number(id), reason: endReason.trim() },
								{ onSuccess: onClose },
							)
						}
					/>
				</View>
			) : null}
		</FormSheet>
	);
}

function FieldInput({
	field,
	value,
	error,
	disabled,
	onChange,
}: {
	field: FieldDef;
	value: string | boolean;
	error?: string;
	disabled?: boolean;
	onChange: (value: string | boolean) => void;
}) {
	const { t } = useTranslation();
	const label = t(field.label);

	if (field.type === "boolean") {
		return (
			<View style={styles.switchRow}>
				<Text style={{ flex: 1, fontWeight: "700" }}>{label}</Text>
				<Switch
					checked={Boolean(value)}
					onCheckedChange={onChange}
					disabled={disabled}
				/>
			</View>
		);
	}

	return (
		<FormField label={label} required={field.required} errorMessage={error}>
			{field.type === "select" ? (
				<Select
					value={String(value) || null}
					options={(field.options ?? []).map((o) => ({
						value: o.value,
						label: t(`status.${o.value}`, { defaultValue: o.label }),
					}))}
					onChange={(v) => !disabled && onChange(v ?? "")}
				/>
			) : (
				<Input
					value={String(value)}
					onChangeText={onChange}
					editable={!disabled}
					textarea={
						field.type === "textarea"
							? 3
							: field.type === "json"
								? 6
								: undefined
					}
					keyboardType={field.type === "number" ? "decimal-pad" : "default"}
					autoCapitalize="none"
					autoCorrect={false}
					placeholder={
						field.placeholder ??
						{
							date: "YYYY-MM-DD",
							datetime: "YYYY-MM-DD HH:mm",
							time: "HH:mm",
							color: "#2C7BE5",
						}[field.type as string]
					}
					style={field.type === "json" ? styles.mono : undefined}
				/>
			)}
		</FormField>
	);
}

/** PUT /admin/patterns/{id}/stops — the whole ordered list at once. */
function PatternStopsEditor({ pattern }: { pattern: Item }) {
	const { t } = useTranslation();
	const replace = useReplacePatternStops();
	const initial = JSON.stringify(
		(pattern.stops ?? []).map((s: Item) => ({
			stopId: s.stopId,
			sequence: s.sequence,
			distanceMeters: s.distanceMeters,
		})),
		null,
		2,
	);
	const [text, setText] = useState(initial);
	const [error, setError] = useState<string>();
	return (
		<View style={styles.block}>
			<FormField label={t("admin.patternStops")} errorMessage={error}>
				<Input
					value={text}
					onChangeText={setText}
					textarea={6}
					autoCapitalize="none"
					style={styles.mono}
				/>
			</FormField>
			<Button
				variant="outline"
				label={t("admin.replaceStops")}
				loading={replace.isPending}
				onPress={() => {
					try {
						const stops = JSON.parse(text);
						setError(undefined);
						replace.mutate({ id: pattern.id, body: { stops } });
					} catch {
						setError(t("validation.json"));
					}
				}}
			/>
		</View>
	);
}

/** PUT /admin/trip-plans/{id}/stop-times — seconds from the day's start. */
function StopTimesEditor({ plan }: { plan: Item }) {
	const { t } = useTranslation();
	const replace = useReplaceStopTimes();
	const [text, setText] = useState(
		JSON.stringify(plan.stopTimes ?? [], null, 2),
	);
	const [error, setError] = useState<string>();
	return (
		<View style={styles.block}>
			<FormField label={t("admin.stopTimes")} errorMessage={error}>
				<Input
					value={text}
					onChangeText={setText}
					textarea={6}
					autoCapitalize="none"
					style={styles.mono}
				/>
			</FormField>
			<Text variant="caption">{t("admin.stopTimesHint")}</Text>
			<Button
				variant="outline"
				label={t("admin.replaceStopTimes")}
				loading={replace.isPending}
				onPress={() => {
					try {
						const stopTimes = JSON.parse(text);
						setError(undefined);
						replace.mutate({ id: plan.id, body: { stopTimes } });
					} catch {
						setError(t("validation.json"));
					}
				}}
			/>
		</View>
	);
}

export function JsonBlock({ value }: { value: unknown }) {
	const { colors } = useTheme();
	return (
		<View style={[styles.json, { backgroundColor: colors.surface }]}>
			<Text style={styles.mono}>{JSON.stringify(value, null, 2)}</Text>
		</View>
	);
}

const styles = StyleSheet.create({
	grow: { flex: 1, minWidth: 140 },
	statusRow: { flexDirection: "row", alignItems: "center", gap: 8 },
	switchRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 10,
		paddingVertical: 4,
	},
	mono: { fontFamily: "monospace", fontSize: 12 },
	block: { gap: 10, paddingTop: 8 },
	danger: { gap: 10, paddingTop: 8 },
	json: { padding: 12, borderRadius: 10 },
});
