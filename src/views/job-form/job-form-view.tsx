import { router, Stack, useLocalSearchParams } from "expo-router";
import { ChevronLeft, ClipboardList, Plus } from "lucide-react-native";
import { useState } from "react";
import { Platform, Pressable, ScrollView, StyleSheet } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { JobFieldTypes } from "@/common/types/job-field.type";
import BottomStickyContainer from "@/components/bottom-sticky-container";
import FieldCard from "@/components/employer/JobForm/JobFormFieldCard";
import WorkerFieldsModal from "@/components/employer/JobWorkers/WorkerFieldsModal";
import { ConfirmModal } from "@/components/modals/Confirm";
import LoadingScreen from "@/components/screens/Loading";
import { Button } from "@/components/ui/button";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { DRAFT_JOB_ID } from "@/features/job/stores/job-form-draft.store";
import { useTheme } from "@/hooks/contexts/theme.context";
import usePlatform from "@/hooks/platform.hook";
import useTranslate from "@/hooks/translate.hook";
import useJobFormView from "./job-form-view.hook";

export default function JobFormView() {
	const { t } = useTranslate("screens.formEditor.");
	const { colors } = useTheme();
	const insets = useSafeAreaInsets();
	const { isIOS } = usePlatform();
	const [footerHeight, setFooterHeight] = useState(0);
	const { id: jobId } = useLocalSearchParams<{ id: string }>();
	const isDraft = jobId === DRAFT_JOB_ID;

	const handleBack = () => {
		if (isDraft) {
			router.replace("/employer/jobs/new");
		} else if (jobId) {
			router.replace(`/employer/jobs/${jobId}`);
		} else {
			router.replace("/employer");
		}
	};
	const {
		fields,
		workerFields,
		isLoading,
		isLoadingWorkerFields,
		isSaving,
		isDirty,
		errors,
		activeId,
		setActiveId,
		addField,
		deleteField,
		moveField,
		updateField,
		showResetConfirm,
		setShowResetConfirm,
		handleReset,
		handleSave,
		workerFieldModalFor,
		setWorkerFieldModalFor,
		selectWorkerField,
		handleSaveWorkerFields,
	} = useJobFormView();
	// Only once there is something to save; scrolling does not hide it.
	const footerVisible = isDirty;

	if (isLoading) return <LoadingScreen />;

	return (
		<View style={styles.container}>
			<Stack.Screen
				options={{
					headerTitle: "",
					headerLeft: () => (
						<Pressable
							onPress={handleBack}
							hitSlop={{ top: 15, bottom: 15, left: 15, right: 150 }}
							accessibilityRole="button"
							accessibilityLabel={t("common.back", {
								defaultValue: "Quay lại",
							})}
							style={
								Platform.OS === "web" ? { paddingHorizontal: 12 } : undefined
							}
						>
							<ChevronLeft color={colors.primary} />
						</Pressable>
					),
					headerRight: () => (
						<Text
							variant="subheading"
							style={styles.headerTitle}
							numberOfLines={1}
						>
							{t("title")}
						</Text>
					),
				}}
			/>
			<ScrollView
				keyboardShouldPersistTaps="handled"
				contentContainerStyle={[
					styles.scrollContent,
					{
						paddingTop: 16 + (isIOS ? 0 : insets.top),
						paddingBottom: (footerVisible ? footerHeight : 16) + insets.bottom,
					},
				]}
			>
				{/* Questions. The title is in the stack header now, on the right
                    opposite the back arrow, rather than a heading over the list. */}
				<View surface="transparent" style={styles.questions}>
					{fields.map((field, index) => (
						<FieldCard
							key={field.id}
							field={field}
							isActive={activeId === field.id}
							hasError={errors.has(field.id)}
							workerFieldName={
								field.workerFieldId
									? workerFields.find((w) => w.id === field.workerFieldId)?.name
									: undefined
							}
							onPress={() => setActiveId(field.id)}
							onChangeName={(name) => updateField(field.id, { name })}
							onChangeType={(type) => updateField(field.id, { type })}
							onToggleRequired={() =>
								updateField(field.id, { required: !field.required })
							}
							onDelete={() => deleteField(field.id)}
							onMoveUp={() => moveField(field.id, "up")}
							onMoveDown={() => moveField(field.id, "down")}
							onSelectWorkerField={() => setWorkerFieldModalFor(field.id)}
							isFirst={index === 0}
							isLast={index === fields.length - 1}
						/>
					))}

					{fields.length === 0 && (
						<View
							surface="surface"
							style={[styles.emptyState, { borderColor: colors.border }]}
						>
							<View
								surface="transparent"
								style={[
									styles.emptyStateIcon,
									{ backgroundColor: colors.primarySubtle },
								]}
							>
								<ClipboardList size={22} color={colors.primary} />
							</View>
							<Text variant="subheading" style={styles.emptyStateTitle}>
								{t("emptyTitle")}
							</Text>
							<Text variant="muted" style={styles.emptyStateText}>
								{t("emptySubtitle")}
							</Text>
						</View>
					)}

					<Button
						variant="outline"
						onPress={addField}
						icon={<Plus size={16} color={colors.text} />}
					>
						{t("common:add")}
					</Button>
				</View>
			</ScrollView>

			<BottomStickyContainer
				onHeightChange={setFooterHeight}
				visible={footerVisible}
				handlePadding={false}
				liftWithKeyboard={false}
			>
				<View surface="transparent" style={styles.buttonRow}>
					<Button
						onPress={() => setShowResetConfirm(true)}
						variant="outline"
						style={styles.actionBtn}
					>
						{t("common:reset")}
					</Button>
					<Button
						onPress={() => handleSave()}
						loading={isSaving}
						style={styles.actionBtn}
					>
						{t("common:save")}
					</Button>
				</View>
			</BottomStickyContainer>

			<ConfirmModal
				visible={showResetConfirm}
				title={t("resetConfirmTitle")}
				description={t("resetConfirmMessage")}
				confirmLabel={t("common:reset")}
				cancelLabel={t("common:cancel")}
				variant="destructive"
				onConfirm={handleReset}
				onCancel={() => setShowResetConfirm(false)}
			/>

			<WorkerFieldsModal
				visible={workerFieldModalFor !== null}
				onClose={() => setWorkerFieldModalFor(null)}
				modalMode="bottom-sheet"
				fields={workerFields}
				linkedId={
					fields.find((f) => f.id === workerFieldModalFor)?.workerFieldId
				}
				linkedQuestions={fields.reduce<Record<string, string[]>>((acc, f) => {
					if (f.workerFieldId)
						(acc[f.workerFieldId] ??= []).push(f.name || t("untitledQuestion"));
					return acc;
				}, {})}
				linkedElsewhereIds={fields
					.filter((f) => f.id !== workerFieldModalFor && f.workerFieldId)
					.map((f) => f.workerFieldId as string)}
				onUnlink={() => {
					if (workerFieldModalFor)
						updateField(workerFieldModalFor, { workerFieldId: null });
				}}
				linkType={
					fields.find((f) => f.id === workerFieldModalFor)?.type ??
					JobFieldTypes.Text
				}
				initialMode="select"
				isLoading={isLoadingWorkerFields}
				onSave={handleSaveWorkerFields}
				onSelect={(workerField) => selectWorkerField(workerField.id)}
			/>
		</View>
	);
}

const styles = StyleSheet.create({
	container: {
		flex: 1,
	},
	questions: { gap: 12 },
	headerTitle: {
		fontSize: 16,
		// The web header puts it flush against the window edge otherwise.
		paddingRight: Platform.OS === "web" ? 12 : 0,
	},
	scrollContent: {
		padding: 16,
		gap: 24,
	},
	emptyState: {
		borderRadius: 12,
		borderWidth: 1,
		padding: 32,
		alignItems: "center",
		gap: 12,
	},
	emptyStateIcon: {
		width: 48,
		height: 48,
		borderRadius: 24,
		alignItems: "center",
		justifyContent: "center",
	},
	emptyStateTitle: {
		fontSize: 17,
		textAlign: "center",
	},
	emptyStateText: {
		fontSize: 14,
		textAlign: "center",
	},
	buttonRow: {
		flexDirection: "row",
		gap: 12,
		width: "100%",
	},
	actionBtn: {
		flex: 1,
	},
});
