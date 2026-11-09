import * as Application from "expo-application";
import { router } from "expo-router";
import { ChevronLeft, LifeBuoy } from "lucide-react-native";
import { useState } from "react";
import {
	KeyboardAvoidingView,
	Platform,
	Pressable,
	ScrollView,
	StyleSheet,
	useWindowDimensions,
} from "react-native";
import useResponsive from "@/hooks/responsive.hook";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Toast from "react-native-toast-message";
import FormField from "@/components/form-field";
import LoginPromptScreen from "@/components/screens/LoginPrompt";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useAuth } from "@/features/auth/hooks/auth.context";
import {
	SUPPORT_CATEGORIES,
	SUPPORT_MESSAGE_MAX,
	SUPPORT_SUBJECT_MAX,
	type SupportCategory,
} from "@/features/support/support.api";
import { useCreateSupportTicket } from "@/features/support/support.query";
import { useTheme } from "@/hooks/contexts/theme.context";
import usePlatform from "@/hooks/platform.hook";
import useTranslate from "@/hooks/translate.hook";

/** The form for a new support ticket. On success it replaces itself with the ticket. */
export default function SupportCreateView() {
	const { t } = useTranslate("view:support.");
	const { colors, isDark } = useTheme();
	const { isIOS } = usePlatform();
	const insets = useSafeAreaInsets();
	const {
		state: { auth },
	} = useAuth();

	const [category, setCategory] = useState<SupportCategory | null>(null);
	const [subject, setSubject] = useState("");
	const [message, setMessage] = useState("");
	const [errors, setErrors] = useState<{
		category?: string;
		subject?: string;
		message?: string;
	}>({});
	const [formError, setFormError] = useState<string | null>(null);
	const { isDesktop } = useResponsive();

	const handleBack = () => {
		if (router.canGoBack()) {
			router.back();
		} else {
			router.replace("/support");
		}
	};

	const create = useCreateSupportTicket();
	const isSubmitting = create.isPending;

	if (!auth) return <LoginPromptScreen />;

	const handleSubmit = async () => {
		const next = {
			category: category ? undefined : t("errors.category"),
			subject: subject.trim() ? undefined : t("errors.subject"),
			message: message.trim() ? undefined : t("errors.message"),
		};
		setErrors(next);
		setFormError(null);
		if (!category || next.subject || next.message) return;

		const result = await create
			.mutateAsync({
				category,
				subject: subject.trim(),
				message: message.trim(),
				platform: Platform.OS,
				appVersion: Application.nativeApplicationVersion ?? undefined,
			})
			.catch(() => ({
				ok: false as const,
				error: "failed" as const,
				message: undefined,
			}));

		if (!result.ok) {
			setFormError(
				result.error === "too-many-tickets"
					? t("errors.tooMany")
					: // The server's own reason when it gave one.
						(result.message ?? t("errors.failed")),
			);
			return;
		}
		Toast.show({ type: "success", text1: t("sent") });
		router.replace(`/support/${result.ticket.id}`);
	};

	return (
		<KeyboardAvoidingView
			style={styles.flex}
			behavior={isIOS ? "padding" : undefined}
		>
			<ScrollView
				style={styles.flex}
				contentContainerStyle={[
					styles.content,
					{
						paddingTop: isDesktop ? 16 : 16 + (isIOS ? 0 : insets.top),
						paddingBottom: insets.bottom + 32,
					},
				]}
				keyboardShouldPersistTaps="handled"
			>
				{isDesktop && (
					<View surface="transparent" style={styles.desktopHeader}>
						<Pressable
							onPress={handleBack}
							accessibilityRole="button"
							accessibilityLabel={t("common.back", { defaultValue: "Quay lại" })}
							style={styles.backBtn}
						>
							<ChevronLeft size={24} color={colors.primary} />
						</Pressable>
						<Text style={[styles.desktopHeaderTitle, { color: colors.text }]}>
							{t("newTitle")}
						</Text>
						<View style={{ width: 40 }} />
					</View>
				)}
				<View surface="transparent" style={styles.desktopWrap}>
				<View
					surface="transparent"
					style={[
						styles.iconWrapper,
						{
							backgroundColor: isDark
								? colors.primary + "20"
								: colors.primarySubtle,
						},
					]}
				>
					<LifeBuoy size={26} color={colors.primary} />
				</View>
				<Text variant="heading" style={styles.title}>
					{t("newTitle")}
				</Text>
				<Text variant="muted" style={styles.subtitle}>
					{t("newSubtitle")}
				</Text>

				<View surface="transparent" style={styles.form}>
					<FormField
						label={t("categoryLabel")}
						errorMessage={errors.category}
						required
					>
						<View surface="transparent" style={styles.chips}>
							{SUPPORT_CATEGORIES.map((c) => {
								const selected = c === category;
								return (
									<Pressable
										key={c}
										onPress={() => {
											setCategory(c);
											setErrors((e) => ({ ...e, category: undefined }));
										}}
										disabled={isSubmitting}
										style={[
											styles.chip,
											{
												borderColor: selected ? colors.primary : colors.border,
												backgroundColor: selected
													? colors.primary + "1A"
													: colors.surface,
											},
										]}
									>
										<Text
											style={[
												styles.chipText,
												{ color: selected ? colors.primary : colors.text },
											]}
										>
											{t(`category.${c}`)}
										</Text>
									</Pressable>
								);
							})}
						</View>
					</FormField>

					<FormField
						label={t("subjectLabel")}
						errorMessage={errors.subject}
						required
					>
						<Input
							placeholder={t("subjectPlaceholder")}
							value={subject}
							onChangeText={setSubject}
							maxLength={SUPPORT_SUBJECT_MAX}
							editable={!isSubmitting}
						/>
					</FormField>

					<FormField
						label={t("messageLabel")}
						errorMessage={errors.message}
						required
					>
						<Input
							placeholder={t("messagePlaceholder")}
							value={message}
							onChangeText={setMessage}
							maxLength={SUPPORT_MESSAGE_MAX}
							editable={!isSubmitting}
							textarea={6}
						/>
						<Text variant="muted" style={styles.counter}>
							{message.length}/{SUPPORT_MESSAGE_MAX}
						</Text>
					</FormField>

					{!!formError && (
						<Text style={[styles.formError, { color: colors.danger }]}>
							{formError}
						</Text>
					)}

					<Button
						label={t("submit")}
						loading={isSubmitting}
						onPress={handleSubmit}
					/>
				</View>
				</View>
			</ScrollView>
		</KeyboardAvoidingView>
	);
}

const styles = StyleSheet.create({
	flex: { flex: 1 },
	content: { paddingHorizontal: 20 },
	desktopHeader: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		maxWidth: 720,
		width: "100%",
		alignSelf: "center",
		marginBottom: 16,
	},
	backBtn: {
		width: 40,
		height: 40,
		borderRadius: 20,
		alignItems: "center",
		justifyContent: "center",
	},
	desktopHeaderTitle: {
		fontSize: 18,
		fontWeight: "700",
	},
	desktopWrap: {
		width: "100%",
		maxWidth: 720,
		alignSelf: "center",
	},
	iconWrapper: {
		width: 52,
		height: 52,
		borderRadius: 16,
		alignItems: "center",
		justifyContent: "center",
		marginBottom: 14,
	},
	title: { fontSize: 24, fontWeight: "700" },
	subtitle: { fontSize: 14, lineHeight: 20, marginTop: 6 },
	form: { marginTop: 24, gap: 18 },
	chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
	chip: {
		borderWidth: 1,
		borderRadius: 999,
		paddingHorizontal: 14,
		paddingVertical: 8,
	},
	chipText: { fontSize: 14, fontWeight: "500" },
	counter: { fontSize: 12, textAlign: "right" },
	formError: { fontSize: 14 },
});
