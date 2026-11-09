import { Trash2 } from "lucide-react-native";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
	ActivityIndicator,
	Pressable,
	ScrollView,
	StyleSheet,
	TextInput,
	View,
} from "react-native";
import generateRandomId from "@/common/functions/generateRandomId";
import type { WorkerField as WorkerFieldOG } from "@/common/interfaces/employer/Job";
import {
	type JobFieldType,
	JobFieldTypes,
} from "@/common/types/job-field.type";
import FieldTypePicker from "@/components/field-type-picker";
import MascotLoading from "@/components/mascot/mascot-loading";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkBox";
import { Text } from "@/components/ui/font-text";
import ModalUI from "@/components/ui/modal";
import { useTheme } from "@/hooks/contexts/theme.context";

type WorkerField = Omit<WorkerFieldOG, "jobId">;

const WorkerFieldsModal = ({
	visible,
	onClose,
	onSelect,
	fields,
	isLoading = false,
	initialMode = "select",
	onSave,
	modalMode = "bottom-sheet",
	linkType,
	linkedId,
	onUnlink,
	linkedElsewhereIds,
	linkedQuestions,
}: {
	/** Names of the form questions each worker field is linked to, by field id. */
	linkedQuestions?: Record<string, string[]>;
	/** Worker fields another question already uses: shown greyed, not pickable. */
	linkedElsewhereIds?: string[];
	/** Confirming with the linked field unchecked calls this. */
	onUnlink?: () => void;
	/** The field already linked to the question, checked when the picker opens. */
	linkedId?: string | null;
	/** Set when picking for a form question: only fields of its type are
	 *  listed, and new ones are made with it (no type picker). */
	linkType?: JobFieldType;
	visible: boolean;
	onClose: () => void;
	onSelect?: (field: WorkerField) => void;
	fields: WorkerField[];
	isLoading?: boolean;
	initialMode?: "select" | "edit";
	modalMode?: "bottom-sheet" | "fullscreen";
	onSave?: (ag: {
		deleted: WorkerField[];
		added: WorkerField[];
		modified: WorkerField[];
	}) => Promise<void>;
}) => {
	const { t } = useTranslation();
	const { colors } = useTheme();
	const [isSaving, setIsSaving] = useState(false);
	const [localFields, setLocalFields] = useState<WorkerField[]>([]);
	const [errors, setErrors] = useState<Set<string>>(new Set());
	const [selectedId, setSelectedId] = useState<string | null>(null);
	const [mode, setMode] = useState<"select" | "edit">(initialMode);

	const isSelectMode = !!onSelect && mode === "select";
	const canSwitchMode = !!onSelect && !!onSave;
	const canUnlink = !!linkedId && !!onUnlink;
	const isTaken = (id: string) => !!linkedElsewhereIds?.includes(id);

	const getFieldName = (name: string) => {
		if (!name) return name;
		const key = `screens.workerFields.fields.${name.toLowerCase()}`;
		const translated = t(key);
		return translated === key ? name : translated;
	};

	// On each open: pick from the list when there is something to pick, else
	// go straight to creating. Waits for loading so an empty list that is
	// merely not fetched yet does not decide it.
	useEffect(() => {
		if (!visible || isLoading || !onSelect || !onSave) return;
		const hasSelectable = fields.some(
			(f) => !linkType || (f.type ?? JobFieldTypes.Text) === linkType,
		);
		setMode(hasSelectable ? "select" : "edit");
		setSelectedId(
			linkedId && fields.some((f) => f.id === linkedId) ? linkedId : null,
		);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [visible, isLoading]);

	useEffect(() => {
		(async () => {
			setLocalFields(fields);
		})();
	}, [fields]);

	const addField = () => {
		const newField: WorkerField = {
			id: generateRandomId(),
			name: "",
			type: linkType ?? JobFieldTypes.Text,
		};
		setLocalFields((prev) => [...prev, newField]);
	};

	const updateFieldType = (id: string, type: JobFieldType) =>
		setLocalFields((prev) =>
			prev.map((f) => (f.id === id ? { ...f, type } : f)),
		);

	const updateField = (id: string, name: string) => {
		setLocalFields((prev) =>
			prev.map((f) => (f.id === id ? { ...f, name } : f)),
		);
		if (errors.has(id)) {
			setErrors((prev) => {
				const next = new Set(prev);
				next.delete(id);
				return next;
			});
		}
	};

	// Asked inline, not in a second <Modal>: that fails on iOS over this one.
	const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
	const pendingDelete = localFields.find((f) => f.id === pendingDeleteId);

	const requestDelete = (field: WorkerField) => {
		if (!field.name.trim() && !linkedQuestions?.[field.id]?.length) {
			deleteField(field.id);
			return;
		}
		setPendingDeleteId(field.id);
	};

	const deleteField = (id: string) => {
		setLocalFields((prev) => prev.filter((f) => f.id !== id));
		if (selectedId === id) setSelectedId(null);
		setErrors((prev) => {
			const next = new Set(prev);
			next.delete(id);
			return next;
		});
	};

	const handleSave = async () => {
		const empty = localFields.filter((f) => !f.name.trim());
		if (empty.length > 0) {
			setErrors(new Set(empty.map((f) => f.id)));
			return;
		}
		setIsSaving(true);
		const originalIds = new Set(fields.map((f) => f.id));
		const added = localFields.filter((f) => !originalIds.has(f.id));
		const modified = localFields.filter((f) => {
			const orig = fields.find((o) => o.id === f.id);
			// Type counts as a change too: a field switched to an image and not
			// renamed would otherwise never be sent.
			return orig && (orig.name !== f.name || orig.type !== f.type);
		});
		const currentIds = new Set(localFields.map((f) => f.id));
		const deleted = fields.filter((f) => !currentIds.has(f.id));

		await onSave?.({ added, deleted, modified });
		setIsSaving(false);
		// Opened to pick: back to the list so the new field can be chosen.
		if (canSwitchMode) {
			setMode("select");
			setSelectedId(linkedId && currentIds.has(linkedId) ? linkedId : null);
			return;
		}
		onClose();
	};

	const handleConfirmSelect = () => {
		if (!selectedId && canUnlink) {
			onUnlink?.();
			onClose();
			return;
		}
		const field = localFields.find((f) => f.id === selectedId);
		if (field) {
			onSelect?.(field);
			onClose();
		}
	};

	const handleReset = () => {
		setLocalFields(fields);
		setErrors(new Set());
		setSelectedId(null);
	};

	const handleToggleMode = () => {
		setMode((m) => (m === "select" ? "edit" : "select"));
		setSelectedId(null);
		setErrors(new Set());
	};

	// Filtered only for display: save diffs against the full `localFields`, so
	// hiding a field here must not look like deleting it.
	const visibleFields = linkType
		? localFields.filter((f) => (f.type ?? JobFieldTypes.Text) === linkType)
		: localFields;

	const Children = (
		<>
			<View
				style={{
					...styles.header,
					padding: modalMode === "fullscreen" ? 16 : undefined,
				}}
			>
				<Text style={[styles.title, { color: colors.text }]}>
					{t("screens.workerFields.title")}
				</Text>
				<View style={styles.headerActions}>
					{canSwitchMode && (
						<Pressable
							onPress={handleToggleMode}
							style={[
								styles.modeBtn,
								{ backgroundColor: colors.primarySubtle },
							]}
						>
							<Text style={[styles.modeBtnText, { color: colors.primary }]}>
								{mode === "select"
									? t("screens.workerFields.edit")
									: t("screens.workerFields.select")}
							</Text>
						</Pressable>
					)}
					{isSaving ? (
						<ActivityIndicator size="small" color={colors.primary} />
					) : isSelectMode ? (
						<Pressable
							onPress={handleConfirmSelect}
							disabled={!selectedId && !canUnlink}
							style={[
								styles.saveBtn,
								{ backgroundColor: colors.primary },
								!selectedId && !canUnlink && styles.saveBtnDisabled,
							]}
						>
							<Text style={styles.saveBtnText}>
								{t("screens.workerFields.confirm")}
							</Text>
						</Pressable>
					) : (
						fields !== localFields && (
							<>
								<Pressable onPress={handleReset} style={styles.resetBtn}>
									<Text style={styles.resetBtnText}>
										{t("screens.workerFields.reset")}
									</Text>
								</Pressable>
								<Pressable
									onPress={handleSave}
									style={[styles.saveBtn, { backgroundColor: colors.primary }]}
								>
									<Text style={styles.saveBtnText}>
										{t("screens.workerFields.save")}
									</Text>
								</Pressable>
							</>
						)
					)}
				</View>
			</View>

			{isLoading ? (
				<View style={styles.center}>
					<MascotLoading size={120} />
				</View>
			) : pendingDelete ? (
				<View style={styles.confirmBox}>
					<Text style={[styles.confirmTitle, { color: colors.text }]}>
						{t("screens.workerFields.deleteTitle")}
					</Text>
					<Text style={[styles.confirmText, { color: colors.text }]}>
						{t("screens.workerFields.deleteMessage", {
							name: getFieldName(pendingDelete.name),
						})}
					</Text>
					{!!linkedQuestions?.[pendingDelete.id]?.length && (
						<Text style={[styles.confirmText, { color: colors.danger }]}>
							{t("screens.workerFields.deleteLinked", {
								questions: linkedQuestions[pendingDelete.id]
									.map((q) => `"${q}"`)
									.join(", "),
							})}
						</Text>
					)}
					<View style={styles.confirmActions}>
						<Button
							variant="outline"
							label={t("common:cancel")}
							onPress={() => setPendingDeleteId(null)}
							style={styles.confirmBtn}
						/>
						<Button
							variant="destructive"
							label={t("screens.workerFields.deleteConfirm")}
							onPress={() => {
								deleteField(pendingDelete.id);
								setPendingDeleteId(null);
							}}
							style={styles.confirmBtn}
						/>
					</View>
				</View>
			) : (
				<ScrollView
					contentContainerStyle={styles.scrollContent}
					keyboardShouldPersistTaps="handled"
					showsVerticalScrollIndicator={false}
				>
					{visibleFields.length === 0 && (
						<View style={styles.empty}>
							<Text style={styles.emptyText}>
								{t("screens.workerFields.noFields")}
							</Text>
							<Text style={styles.emptySubtext}>
								{t("screens.workerFields.addFirstField")}
							</Text>
						</View>
					)}

					{visibleFields.map((field) => {
						const taken = isSelectMode && isTaken(field.id);
						return (
							<Pressable
								key={field.id}
								disabled={taken}
								style={[
									styles.fieldRow,
									!isSelectMode && !linkType && styles.fieldRowEdit,
									taken && styles.fieldRowTaken,
								]}
								onPress={
									isSelectMode && !taken
										? () =>
												setSelectedId(selectedId === field.id ? null : field.id)
										: undefined
								}
							>
								{isSelectMode && (
									<Checkbox
										checked={selectedId === field.id}
										onCheckedChange={() =>
											!taken &&
											setSelectedId(selectedId === field.id ? null : field.id)
										}
									/>
								)}
								{/* Picking: the name is plain text and the whole row selects. An
                input here swallowed the tap and sat in a grey box. */}
								{isSelectMode ? (
									<View style={styles.fieldNameBlock}>
										<Text style={[styles.fieldName, { color: colors.text }]}>
											{getFieldName(field.name)}
										</Text>
										{taken && (
											<Text
												style={[styles.takenHint, { color: colors.textMuted }]}
											>
												{t("screens.workerFields.linkedElsewhere")}
											</Text>
										)}
									</View>
								) : (
									<TextInput
										style={[
											styles.fieldInput,
											{ color: colors.text, borderColor: colors.border },
											linkType && styles.fieldInputInline,
											errors.has(field.id) && styles.fieldInputError,
										]}
										value={field.name}
										onChangeText={(v) => updateField(field.id, v)}
										placeholder={t("screens.workerFields.fieldNamePlaceholder")}
										placeholderTextColor="#9ca3af"
									/>
								)}
								{errors.has(field.id) && (
									<Text style={styles.errorText}>
										{t("screens.workerFields.required")}
									</Text>
								)}
								{/* Not in select mode: there the list is being picked from, not
                  edited, and the type belongs to whoever defined the field.
                  The name has the first line to itself; the type and delete
                  share the next. */}
								{!isSelectMode && (
									<View style={styles.editActions}>
										{!linkType && (
											<View style={styles.typeRow}>
												<FieldTypePicker
													value={field.type ?? JobFieldTypes.Text}
													onChange={(type) => updateFieldType(field.id, type)}
												/>
											</View>
										)}
										<Pressable
											onPress={() => requestDelete(field)}
											style={styles.deleteBtn}
											hitSlop={8}
										>
											<Trash2 size={16} color="#ef4444" />
										</Pressable>
									</View>
								)}
							</Pressable>
						);
					})}

					{!isSelectMode && (
						<Pressable
							onPress={addField}
							style={[styles.addBtn, { borderColor: colors.primary }]}
						>
							<Text style={[styles.addBtnText, { color: colors.primary }]}>
								+ {t("screens.workerFields.addField")}
							</Text>
						</Pressable>
					)}
				</ScrollView>
			)}
		</>
	);

	if (!visible) return null;
	if (modalMode === "fullscreen") return Children;

	return (
		<ModalUI
			visible={visible}
			onVisibleChange={(v) => {
				if (!v) onClose();
			}}
			mode={modalMode}
		>
			<View style={styles.modalWrapper}>{Children}</View>
		</ModalUI>
	);
};

export default WorkerFieldsModal;

const styles = StyleSheet.create({
	modalWrapper: {
		paddingTop: 16,
		// One field, or none, must not leave a sliver of a sheet.
		minHeight: 440,
	},
	header: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		paddingHorizontal: 16,
		paddingBottom: 12,
		borderBottomWidth: 1,
		borderBottomColor: "#f3f4f6",
	},
	title: { fontSize: 16, fontWeight: "700" },
	headerActions: { flexDirection: "row", gap: 8, alignItems: "center" },
	modeBtn: {
		paddingHorizontal: 12,
		paddingVertical: 6,
		borderRadius: 8,
	},
	modeBtnText: { fontSize: 13, fontWeight: "600" },
	resetBtn: {
		paddingHorizontal: 12,
		paddingVertical: 6,
		borderRadius: 8,
		backgroundColor: "#f3f4f6",
	},
	resetBtnText: { fontSize: 13, fontWeight: "500", color: "#6b7280" },
	saveBtn: {
		paddingHorizontal: 12,
		paddingVertical: 6,
		borderRadius: 8,
	},
	saveBtnDisabled: { opacity: 0.4 },
	saveBtnText: { fontSize: 13, fontWeight: "600", color: "#fff" },
	scrollContent: { padding: 16, gap: 10 },
	fieldRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
	},
	// A field being edited: the name on a full-width line of its own.
	fieldRowEdit: { flexDirection: "column", alignItems: "stretch", gap: 8 },
	editActions: { flexDirection: "row", alignItems: "center", gap: 8 },
	typeRow: { flex: 1 },
	fieldInput: {
		width: "100%",
		borderWidth: 1,
		borderColor: "#e5e7eb",
		borderRadius: 8,
		paddingHorizontal: 12,
		paddingVertical: 9,
		fontSize: 14,
	},
	confirmBox: { padding: 16, gap: 12 },
	confirmTitle: { fontSize: 16, fontWeight: "700" },
	confirmText: { fontSize: 14, lineHeight: 20 },
	confirmActions: { flexDirection: "row", gap: 12 },
	confirmBtn: { flex: 1 },
	fieldRowTaken: { opacity: 0.45 },
	fieldNameBlock: { flex: 1 },
	takenHint: { fontSize: 12, marginTop: -6, paddingBottom: 4 },
	fieldName: { flex: 1, fontSize: 15, paddingVertical: 10 },
	// Type is fixed by the question, so the delete button shares the input's row.
	fieldInputInline: { flex: 1, width: undefined },
	fieldInputError: { borderColor: "#ef4444", backgroundColor: "#fef2f2" },
	errorText: {
		fontSize: 11,
		color: "#ef4444",
		marginTop: -4,
	},
	deleteBtn: {
		width: 36,
		height: 36,
		alignItems: "center",
		justifyContent: "center",
		backgroundColor: "#fef2f2",
		borderRadius: 8,
	},
	addBtn: {
		borderWidth: 1.5,
		borderStyle: "dashed",
		borderRadius: 8,
		paddingVertical: 10,
		alignItems: "center",
		marginTop: 4,
	},
	addBtnText: { fontSize: 14, fontWeight: "600" },
	center: { paddingVertical: 40, alignItems: "center" },
	empty: { paddingVertical: 32, alignItems: "center", gap: 4 },
	emptyText: { fontSize: 15, fontWeight: "600", color: "#374151" },
	emptySubtext: { fontSize: 13, color: "#9ca3af" },
});
