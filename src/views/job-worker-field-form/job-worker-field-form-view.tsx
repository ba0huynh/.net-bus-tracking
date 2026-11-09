import { router, useLocalSearchParams } from "expo-router";
import { goBackOrHome } from "@/hooks/useDefaultScreenOptions";
import { useEffect, useState } from "react";
import { KeyboardAvoidingView, ScrollView, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useForm, useSelector } from "@tanstack/react-form";
import {
	type JobFieldType,
	JobFieldTypes,
} from "@/common/types/job-field.type";
import BottomStickyContainer from "@/components/bottom-sticky-container";
import FieldTypePicker from "@/components/field-type-picker";
import FormField from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { saveJobWorkerFields } from "@/features/job-worker-field/job-worker-field.keys";
import { useJobWorkerFields } from "@/features/job-worker-field/job-worker-field.query";
import {
	DRAFT_JOB_ID,
	useJobFormDraftStore,
} from "@/features/job/stores/job-form-draft.store";
import usePlatform from "@/hooks/platform.hook";
import useTranslate from "@/hooks/translate.hook";

/**
 * One page for both create and rename — the endpoint is the same PUT, and the
 * only difference is whether an `id` rides along. `fieldId` in the URL is what
 * switches it.
 */
export default function JobWorkerFieldFormView() {
	const { id: jobId, fieldId } = useLocalSearchParams<{
		id: string;
		fieldId?: string;
	}>();
	const { token, showAuthModal } = useAuth();
	const { t } = useTranslate("view:workerFields.");
	const { isIOS } = usePlatform();
	const insets = useSafeAreaInsets();
	const [footerHeight, setFooterHeight] = useState(0);

	// The list this page was opened from — already read, so a rename starts
	// with the current name in the box.
	const isDraft = jobId === DRAFT_JOB_ID;
	const savedExisting = useJobWorkerFields(jobId, !isDraft).data?.find(
		(f) => f.id === fieldId,
	);
	const draftExisting = useJobFormDraftStore((state) =>
		state.workerFields.find((f) => f.id === fieldId),
	);
	const existing = isDraft ? draftExisting : savedExisting;
	const [isSaving, setIsSaving] = useState(false);
	const isRename = !!fieldId;
	// Chosen when the field is made; a rename keeps the type it was given.
	const [type, setType] = useState<JobFieldType>(JobFieldTypes.Text);

	const form = useForm({
		defaultValues: {
			name: existing?.name ?? "",
		},
		onSubmit: async ({ value }) => {
			const trimmed = value.name.trim();
			if (!trimmed || trimmed === existing?.name) return;
			if (isDraft) {
				const store = useJobFormDraftStore.getState();
				store.setWorkerFields(
					isRename
						? store.workerFields.map((f) =>
								f.id === fieldId ? { ...f, name: trimmed } : f,
							)
						: [
								...store.workerFields,
								{ id: `worker_field_${Date.now()}`, name: trimmed, type },
							],
				);
				goBackOrHome(`/employer/jobs/${jobId}/worker-fields/new`);
				return;
			}
			if (!token) return showAuthModal();
			setIsSaving(true);
			try {
				// Send only this one field: the PUT is an upsert, not a replace, so
				// the employer's other columns are untouched by leaving them out.
				await saveJobWorkerFields({
					jobId,
					token,
					fields: [isRename ? { id: fieldId, name: trimmed } : { name: trimmed, type }],
				});
				goBackOrHome(`/employer/jobs/${jobId}/worker-fields/new`);
			} finally {
				setIsSaving(false);
			}
		},
	});

	const nameValue = useSelector(form.store, (s) => s.values.name);
	const isSubmitting = useSelector(form.store, (s) => s.isSubmitting);

	useEffect(() => {
		if (existing?.name) {
			form.setFieldValue("name", existing.name);
		}
	}, [existing?.name]);

	const trimmed = nameValue.trim();
	const canSave = trimmed.length > 0 && trimmed !== existing?.name && !isSaving && !isSubmitting;

	return (
		<View style={styles.container}>
			<KeyboardAvoidingView
				behavior={isIOS ? "padding" : undefined}
				style={styles.container}
			>
				<ScrollView
					contentContainerStyle={[
						styles.content,
						{
							paddingTop: 16 + (isIOS ? 0 : insets.top),
							paddingBottom: footerHeight + insets.bottom,
						},
					]}
					keyboardShouldPersistTaps="handled"
				>
					<View surface="transparent" style={styles.headerBlock}>
						<Text variant="subheading" style={styles.title}>
							{t(isRename ? "renameTitle" : "createTitle")}
						</Text>
						<Text variant="muted" style={styles.description}>
							{t("formDescription")}
						</Text>
					</View>

					<form.Field
						name="name"
						children={(field) => (
							<FormField label={t("nameLabel")}>
								<Input
									value={field.state.value}
									onChangeText={field.handleChange}
									placeholder={t("namePlaceholder")}
									autoFocus={!isRename}
									returnKeyType="done"
									onSubmitEditing={form.handleSubmit}
								/>
							</FormField>
						)}
					/>

					{!isRename && (
						<FormField label={t("typeLabel")}>
							<FieldTypePicker value={type} onChange={setType} />
						</FormField>
					)}

					<Text variant="muted" style={styles.hint}>
						{t("nameHint")}
					</Text>
				</ScrollView>
			</KeyboardAvoidingView>

			<BottomStickyContainer
				onHeightChange={setFooterHeight}
				handlePadding={false}
			>
				<View surface="transparent" style={styles.footerRow}>
					<Button
						onPress={() => router.back()}
						variant="outline"
						disabled={isSaving || isSubmitting}
						style={styles.footerBtn}
						label={t("common:cancel")}
					/>
					<Button
						onPress={form.handleSubmit}
						loading={isSaving || isSubmitting}
						disabled={!canSave}
						style={styles.footerBtn}
						label={t(isRename ? "common:save" : "common:create")}
					/>
				</View>
			</BottomStickyContainer>
		</View>
	);
}

const styles = StyleSheet.create({
	container: { flex: 1 },
	content: { paddingHorizontal: 16, gap: 16 },
	headerBlock: { gap: 2 },
	title: { fontSize: 18 },
	description: { fontSize: 13 },
	hint: { fontSize: 12, lineHeight: 17 },
	footerRow: { flexDirection: "row", gap: 12, width: "100%" },
	footerBtn: { flex: 1 },
});
