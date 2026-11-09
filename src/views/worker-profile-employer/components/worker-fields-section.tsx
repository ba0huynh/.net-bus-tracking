import { useQueryClient } from "@tanstack/react-query";
import { ClipboardList } from "lucide-react-native";
import { useState } from "react";
import { ActivityIndicator, StyleSheet } from "react-native";
import Toast from "react-native-toast-message";
import {
	isUploadField,
	type JobFieldType,
} from "@/common/types/job-field.type";
import FieldFilesView from "@/components/field-files-view";
import FieldUploadInput, {
	type PickedFile,
	uploadPickedFiles,
} from "@/components/field-upload-input";
import Section from "@/components/section";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useAuth } from "@/features/auth/hooks/auth.context";
import JobWorkerFieldApi from "@/features/job-worker-field/job-worker-field.api";
import { workerFieldValuesQuery } from "@/features/job-worker-field/job-worker-field.query";
import type { WorkerFieldValueType } from "@/features/job-worker-field/job-worker-field.type";
import { useTheme } from "@/hooks/contexts/theme.context";
import useTranslate from "@/hooks/translate.hook";

type DisplayField = {
	id: string;
	name: string;
	type: JobFieldType;
	value: string | null;
	/** Urls for an upload field, already resolved by the server. */
	files?: string[] | null;
};

/**
 * The employer's own columns on this worker, readable from the profile and
 * editable in place.
 *
 * Two different shapes are in play. The profile's `fields` is what shows: its
 * `id` is the *field* id and it carries no value id. Editing needs both ids, so
 * opening the editor fetches `details-new`, which is the only endpoint that
 * returns them.
 */
export default function WorkerFieldsSection({
	jobId,
	workerId,
	fields,
	onSaved,
}: {
	jobId: string;
	workerId: string;
	fields: DisplayField[];
	/** Re-reads the profile, so the display rows show what was just written. */
	onSaved: () => Promise<void> | void;
}) {
	const { t } = useTranslate("view:workerProfile.");
	const { colors } = useTheme();
	const { token } = useAuth();
	const queryClient = useQueryClient();

	const [rows, setRows] = useState<WorkerFieldValueType[] | null>(null);
	const [drafts, setDrafts] = useState<Record<string, string>>({});
	/**
	 * The upload fields' drafts, seeded from what is already stored.
	 *
	 * `keys` and `files` arrive as a pair — the key to send back, the url to
	 * draw — so a set that is added to keeps the files already in it instead of
	 * replacing them.
	 */
	const [fileDrafts, setFileDrafts] = useState<Record<string, PickedFile[]>>(
		{},
	);
	const [isOpening, setIsOpening] = useState(false);
	const [isSaving, setIsSaving] = useState(false);

	// Nothing to show and nothing to edit — fields are defined on the job's own
	// screen, not here.
	if (fields.length === 0) return null;

	const isEditing = rows !== null;

	async function openEditor() {
		if (!token || isOpening) return;
		setIsOpening(true);
		try {
			// Asked for when the editor opens rather than kept on screen: the
			// rows below are the answer the drafts are compared against, and
			// must not move while the form is open.
			const values = await queryClient.fetchQuery(
				workerFieldValuesQuery({ token, jobId, workerId }),
			);
			setRows(values);
			setDrafts(
				Object.fromEntries(values.map((v) => [v.fieldId, v.value ?? ""])),
			);
			setFileDrafts(
				Object.fromEntries(
					values.map((v) => [
						v.fieldId,
						(v.keys ?? []).map((key, index) => ({
							key,
							uri: v.files?.[index] ?? key,
						})),
					]),
				),
			);
		} catch {
			Toast.show({ type: "error", text1: t("fieldsLoadFailed") });
		} finally {
			setIsOpening(false);
		}
	}

	function closeEditor() {
		setRows(null);
		setDrafts({});
		setFileDrafts({});
	}

	async function handleSave() {
		if (!token || !rows || isSaving) return;
		// Only what actually moved. Sending an unchanged row costs nothing on
		// the server but a create sent twice makes a duplicate value, so the
		// fewer writes the better.
		const changed = rows.filter((row) => {
			if (isUploadField(row.type)) {
				// A file picked but not sent has no key yet, so it compares
				// unequal to every stored key and marks the row changed.
				const next = (fileDrafts[row.fieldId] ?? []).map((f) => f.key);
				const before = row.keys ?? [];
				return (
					next.length !== before.length ||
					next.some((key, index) => key !== before[index])
				);
			}
			return (drafts[row.fieldId] ?? "") !== (row.value ?? "");
		});
		if (changed.length === 0) return closeEditor();

		setIsSaving(true);
		try {
			// Upload now, not when the files were picked: an editor opened and
			// cancelled leaves nothing behind in storage. Files already stored
			// pass through untouched.
			const uploaded: Record<string, PickedFile[]> = {};
			for (const row of changed) {
				if (!isUploadField(row.type)) continue;
				uploaded[row.fieldId] = await uploadPickedFiles(
					fileDrafts[row.fieldId] ?? [],
					{
						type: row.type,
						storagePrefix: `jobs/${jobId}/workers/${workerId}/fields/${row.fieldId}`,
						token,
					},
				);
			}
			// Kept, so a save that fails after this does not upload them twice.
			setFileDrafts((prev) => ({ ...prev, ...uploaded }));

			await JobWorkerFieldApi.setWorkerValues({
				token,
				jobId,
				workerId,
				values: changed.map((row) => ({
					// `id` is the value row, and only when one already exists —
					// omitting it on an existing value would create a second.
					...(row.id ? { id: row.id } : {}),
					fieldId: row.fieldId,
					// One or the other: sending both would leave a row claiming
					// to be answered two ways.
					...(isUploadField(row.type)
						? {
								keys: (uploaded[row.fieldId] ?? [])
									.map((f) => f.key)
									.filter((key): key is string => !!key),
							}
						: { value: drafts[row.fieldId] ?? "" }),
				})),
			});
			closeEditor();
			// The write answers with a bare `"res"` that says nothing, so the
			// refetch is both the confirmation and where new value ids come
			// from.
			await onSaved();
		} catch {
			Toast.show({ type: "error", text1: t("fieldsSaveFailed") });
		} finally {
			setIsSaving(false);
		}
	}

	return (
		<Section title={t("fields")} Icon={ClipboardList}>
			<View
				surface="surface"
				style={[styles.card, { borderColor: colors.border }]}
			>
				{isEditing
					? rows.map((row) => (
							<View
								key={row.fieldId}
								surface="transparent"
								style={styles.editRow}
							>
								<Text
									variant="muted"
									style={styles.editLabel}
									numberOfLines={2}
								>
									{row.name}
								</Text>
								{isUploadField(row.type) ? (
									<FieldUploadInput
										type={row.type}
										files={fileDrafts[row.fieldId] ?? []}
										onChange={(next) =>
											setFileDrafts((prev) => ({
												...prev,
												[row.fieldId]: next,
											}))
										}
										disabled={isSaving}
									/>
								) : (
									<Input
										value={drafts[row.fieldId] ?? ""}
										onChangeText={(v) =>
											setDrafts((prev) => ({ ...prev, [row.fieldId]: v }))
										}
										placeholder={t("noValue")}
									/>
								)}
							</View>
						))
					: // Unanswered fields stay: they are the prompt to fill them in
						fields.map((field) => (
							<View key={field.id} surface="transparent" style={styles.infoRow}>
								<Text variant="muted" style={styles.infoLabel}>
									{field.name}
								</Text>
								{isUploadField(field.type) && field.files?.length ? (
									<View surface="transparent" style={styles.infoValue}>
										<FieldFilesView type={field.type} files={field.files} />
									</View>
								) : (
									<Text style={styles.infoValue}>
										{field.value || t("noValue")}
									</Text>
								)}
							</View>
						))}
			</View>

			<View surface="transparent" style={styles.actions}>
				{isEditing ? (
					<>
						<Button
							onPress={closeEditor}
							variant="outline"
							size="sm"
							disabled={isSaving}
							style={styles.actionBtn}
							label={t("translation:common.cancel")}
						/>
						<Button
							onPress={handleSave}
							size="sm"
							loading={isSaving}
							style={styles.actionBtn}
							label={t("common:save")}
						/>
					</>
				) : isOpening ? (
					<ActivityIndicator size="small" color={colors.primary} />
				) : (
					<Button
						onPress={openEditor}
						variant="outline"
						size="sm"
						label={t("fieldsEdit")}
					/>
				)}
			</View>
		</Section>
	);
}

const styles = StyleSheet.create({
	card: {
		borderRadius: 12,
		borderWidth: StyleSheet.hairlineWidth,
		paddingHorizontal: 14,
		paddingVertical: 4,
	},
	infoRow: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		gap: 16,
		paddingVertical: 10,
	},
	infoLabel: { flex: 1, fontSize: 14 },
	infoValue: {
		flexShrink: 0,
		maxWidth: "55%",
		fontSize: 14,
		fontWeight: "600",
	},

	editRow: { paddingVertical: 10, gap: 6 },
	editLabel: { fontSize: 13 },

	actions: { flexDirection: "row", alignItems: "center", gap: 8 },
	actionBtn: { flex: 1 },
});
