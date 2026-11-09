import { router, useLocalSearchParams } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import {
	ActivityIndicator, 
	KeyboardAvoidingView,
	Pressable,
	ScrollView,
	StyleSheet,
	TextInput,
	useWindowDimensions } from "react-native";
import useResponsive from "@/hooks/responsive.hook";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useForm } from "@tanstack/react-form";
import { isUploadField, JobFieldTypes } from "@/common/types/job-field.type";
import FieldUploadInput from "@/components/field-upload-input";
import { Button } from "@/components/ui/button";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useTheme } from "@/hooks/contexts/theme.context";
import usePlatform from "@/hooks/platform.hook";
import { useApplicationFormStore } from "./application-form.store";

/** The form a worker fills in when a job asks for extra answers. */
export default function ApplicationFormView() {
	const { colors, isDark } = useTheme();
	const { t } = useTranslation();
	const { isIOS } = usePlatform();
	const insets = useSafeAreaInsets();
	const { isDesktop } = useResponsive();
	const { jobId: routeJobId } = useLocalSearchParams<{ jobId: string }>();

	const {
		jobTitle,
		fields,
		values,
		files,
		errors,
		isSubmitting,
		onFieldChange,
		onFieldFilesChange,
		onSubmit,
		onClose } = useApplicationFormStore();

	const form = useForm({
		defaultValues: {
			answers: values,
			files },
		onSubmit: async () => {
			onSubmit();
		} });

	useEffect(() => {
		// Opened with no form behind it — a deep link, or a reload that lost the
		// detail screen's state. There is nothing to fill in, so show the job.
		if (useApplicationFormStore.getState().fields.length === 0) {
			router.replace(`/job/${routeJobId}` as any);
			return;
		}
		useApplicationFormStore.setState({ isPageMounted: true });
		return () => {
			useApplicationFormStore.setState({ isPageMounted: false });
			// Left by swiping back or the hardware button rather than the close
			// control: the form was abandoned, so the detail screen has to hear it —
			// otherwise it would still think a form was open. Read fresh, not from
			// the render above, which would be stale by the time this runs.
			const state = useApplicationFormStore.getState();
			if (state.fields.length > 0) state.onClose();
		};
	}, [routeJobId]);

	return (
		<View surface="background" style={styles.container}>
			{/* iOS takes its header from the stack; Android has none, so the page
          draws its own — the hardware back button still works either way. */}
			{!isIOS && (
				<View
					surface="surface"
					style={[
						styles.header,
						{ paddingTop: insets.top + (isDesktop ? 12 : 8), borderBottomColor: colors.border },
					]}
				>
					<View surface="transparent" style={styles.headerInner}>
						<Pressable onPress={onClose} hitSlop={12} style={styles.backButton}>
							<ChevronLeft color={colors.primary} />
						</Pressable>
						<Text variant="heading" style={styles.headerTitle}>
							{t("screens.jobDetail.applicationForm")}
						</Text>
					</View>
				</View>
			)}

			{/* `padding` on iOS so the submit button rises with the keyboard, in step
          with it; Android pans the window itself (app.config.ts). */}
			<KeyboardAvoidingView
				style={styles.flex}
				behavior={isIOS ? "padding" : undefined}
				keyboardVerticalOffset={isIOS ? insets.top + 44 : 0}
			>
				<ScrollView
					style={styles.flex}
					contentContainerStyle={[
						styles.fieldsContainer,
						isDesktop && styles.desktopFieldsContainer,
					]}
					keyboardShouldPersistTaps="handled"
					keyboardDismissMode="on-drag"
					showsVerticalScrollIndicator={false}
				>
					{!!jobTitle && (
						<Text variant="muted" style={styles.subtitle} numberOfLines={2}>
							{jobTitle}
						</Text>
					)}

					{fields.map((field) => (
						<View
							surface="transparent"
							key={field.id}
							style={styles.fieldWrapper}
						>
							<Text style={[styles.fieldLabel, { color: colors.text }]}>
								{field.name}
								{field.required && (
									<Text style={{ color: colors.danger }}> *</Text>
								)}
							</Text>
							{isUploadField(field.type ?? JobFieldTypes.Text) ? (
								// Preview only — nothing is uploaded until the form is sent,
								// so a form abandoned halfway leaves nothing in storage.
								<form.Field
									name={`files.${field.id}` as any}
									children={(subField) => (
										<FieldUploadInput
											type={field.type ?? JobFieldTypes.Text}
											files={
												(subField.state.value as any) ?? files[field.id] ?? []
											}
											onChange={(next) => {
												subField.handleChange(next as any);
												onFieldFilesChange(field.id, next);
											}}
											disabled={isSubmitting}
										/>
									)}
								/>
							) : (
								<form.Field
									name={`answers.${field.id}` as any}
									children={(subField) => {
										const val =
											(subField.state.value as string) ??
											values[field.id] ??
											"";
										return (
											<TextInput
												style={[
													styles.fieldInput,
													{
														backgroundColor: colors.background,
														borderColor: colors.border,
														color: colors.text },
													errors[field.id]
														? {
																borderColor: colors.danger,
																backgroundColor: isDark
																	? colors.danger + "10"
																	: "#fef2f2" }
														: null,
												]}
												value={val}
												onChangeText={(value) => {
													subField.handleChange(value as any);
													onFieldChange(field.id, value);
												}}
												placeholderTextColor={colors.textMuted}
												multiline
											/>
										);
									}}
								/>
							)}
							{errors[field.id] && (
								<Text style={[styles.errorText, { color: colors.danger }]}>
									{errors[field.id]}
								</Text>
							)}
						</View>
					))}
				</ScrollView>

				<View
					surface="surface"
					style={[
						styles.footer,
						{
							paddingBottom: Math.max(insets.bottom, 12),
							borderTopColor: colors.border },
					]}
				>
					<View surface="transparent" style={styles.footerInner}>
						<Button
							onPress={form.handleSubmit}
							disabled={isSubmitting}
							style={styles.submitButton}
						>
							{isSubmitting ? (
								<ActivityIndicator color="#fff" size="small" />
							) : (
								<Text style={styles.submitButtonText}>
									{t("screens.jobDetail.applyForJob")}
								</Text>
							)}
						</Button>
					</View>
				</View>
			</KeyboardAvoidingView>
		</View>
	);
}

const styles = StyleSheet.create({
	container: { flex: 1 },
	flex: { flex: 1 },
	header: {
		paddingHorizontal: 12,
		paddingBottom: 12,
		borderBottomWidth: 1 },
	headerInner: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		width: "100%",
		maxWidth: 720,
		alignSelf: "center" },
	backButton: { width: 32, height: 32, justifyContent: "center" },
	headerTitle: { fontSize: 18 },
	subtitle: { fontWeight: "600", marginBottom: -8 },
	fieldsContainer: { padding: 16, gap: 24 },
	desktopFieldsContainer: {
		maxWidth: 720,
		width: "100%",
		alignSelf: "center" },
	fieldWrapper: { gap: 8 },
	fieldLabel: { fontSize: 15, fontWeight: "700" },
	fieldInput: {
		borderWidth: 1.5,
		borderRadius: 12,
		paddingHorizontal: 16,
		paddingVertical: 12,
		fontSize: 16,
		minHeight: 56,
		textAlignVertical: "top" },
	errorText: { fontSize: 13, fontWeight: "600", marginTop: 4 },
	footer: {
		paddingHorizontal: 20,
		paddingTop: 16,
		borderTopWidth: 1 },
	footerInner: {
		width: "100%",
		maxWidth: 720,
		alignSelf: "center" },
	submitButton: { width: "100%", height: 56, borderRadius: 16 },
	submitButtonText: { color: "#ffffff", fontSize: 16, fontWeight: "800" } });
