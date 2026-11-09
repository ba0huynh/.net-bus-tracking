import { useRouter } from "expo-router";
import { Building2 } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
	ActivityIndicator,
	StyleSheet,
	TextInput,
	TouchableOpacity,
} from "react-native";
import Animated, { useAnimatedStyle } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useForm, useSelector } from "@tanstack/react-form";
import { noShadow, shadow } from "@/common/styles/shadow";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useAuth } from "@/features/auth/hooks/auth.context";
import OrganizationApi from "@/features/organization/organization.api";
import { updateOrganizations } from "@/features/organization/organization.keys";
import { useKeyboard } from "@/hooks/contexts/keyboard.context";
import { useTheme } from "@/hooks/contexts/theme.context";
import usePlatform from "@/hooks/platform.hook";

const OrganizationCreateView = () => {
	const { token } = useAuth();
	const { t } = useTranslation();
	const router = useRouter();
	const { colors, isDark } = useTheme();
	const insets = useSafeAreaInsets();
	const { isIOS } = usePlatform();
	const { keyboardHeight } = useKeyboard();

	const [isLoading, setIsLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const form = useForm({
		defaultValues: {
			name: "",
		},
		onSubmit: async ({ value }) => {
			const trimmed = value.name.trim();
			if (!trimmed || isLoading) return;
			setError(null);
			setIsLoading(true);
			try {
				const id = await OrganizationApi.create({
					token: token!,
					name: trimmed,
				});
				// Only the id comes back; the rest is what was just typed, and the
				// creator is its owner.
				updateOrganizations((list) => [
					...list,
					{ id, name: trimmed, status: null, isOwner: true },
				]);
				form.reset();
				router.back();
			} catch {
				setError(t("common.errors.somethingWentWrong"));
			} finally {
				setIsLoading(false);
			}
		},
	});

	const nameValue = useSelector(form.store, (s) => s.values.name);
	const isValid = nameValue.trim().length > 0;

	// Shrinks the page to the space the keyboard leaves, so the footer rides up
	// with it instead of sitting behind it. KeyboardAvoidingView did this on iOS
	// only — Android was left with the buttons under the keyboard, and this hook
	// drives both from the same measured height.
	//
	// The inset comes off here because the footer still pays it below: the
	// keyboard covers the home indicator, so counting it at both ends would leave
	// a gap the height of the indicator between the buttons and the keyboard.
	const avoidKeyboardStyle = useAnimatedStyle(() => ({
		paddingBottom: Math.max(keyboardHeight.value - insets.bottom, 0),
	}));

	return (
		<Animated.View
			style={[
				styles.container,
				{ backgroundColor: colors.background },
				avoidKeyboardStyle,
			]}
		>
			{/* iOS gets the stack header from the organizations layout; Android has
          none, so the content clears the status bar itself. */}
			<View
				surface="background"
				style={[styles.content, { paddingTop: 24 + (isIOS ? 0 : insets.top) }]}
			>
				{/* Icon */}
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
					<Building2 size={28} color={colors.primary} />
				</View>

				{/* Heading */}
				<Text variant="heading" style={styles.title}>
					{t("screens.newOrganization.title")}
				</Text>
				<Text variant="muted" style={styles.subtitle}>
					{t("screens.newOrganization.subtitle")}
				</Text>

				{/* Input */}
				<View surface="transparent" style={styles.fieldWrapper}>
					<Text style={[styles.label, { color: colors.text }]}>
						{t("screens.newOrganization.organizationName")}
					</Text>
					<form.Field
						name="name"
						children={(field) => (
							<TextInput
								style={[
									styles.input,
									{
										backgroundColor: isDark ? colors.surface : "#ffffff",
										borderColor: colors.border,
										color: colors.text,
									},
									error ? { borderColor: colors.danger } : null,
								]}
								placeholder={t(
									"screens.newOrganization.organizationNamePlaceholder",
								)}
								placeholderTextColor={colors.textMuted}
								value={field.state.value}
								onChangeText={(v) => {
									field.handleChange(v);
									if (error) setError(null);
								}}
								autoFocus
								autoCorrect={false}
								returnKeyType="done"
								onSubmitEditing={() => form.handleSubmit()}
							/>
						)}
					/>
					{error && (
						<Text style={[styles.errorText, { color: colors.danger }]}>
							{error}
						</Text>
					)}
				</View>
			</View>

			{/* Footer */}
			<View
				surface="surface"
				style={[
					styles.footer,
					{
						paddingBottom: insets.bottom + 12,
						borderTopColor: colors.border,
					},
				]}
			>
				<TouchableOpacity
					style={[
						styles.cancelButton,
						{ borderColor: colors.border, backgroundColor: colors.surface },
					]}
					onPress={() => router.back()}
					activeOpacity={0.7}
				>
					<Text style={[styles.cancelText, { color: colors.textMuted }]}>
						{t("screens.newOrganization.cancel")}
					</Text>
				</TouchableOpacity>

				<TouchableOpacity
					style={[
						styles.submitButton,
						{
							backgroundColor: colors.primary,
							...shadow({
								color: colors.primary,
								offsetX: 0,
								offsetY: 4,
								opacity: 0.25,
								blur: 8,
								elevation: 4,
							}),
						},
						!isValid && {
							backgroundColor: colors.primary + "50",
							elevation: 0,
							...noShadow,
						},
					]}
					onPress={() => form.handleSubmit()}
					activeOpacity={0.85}
					disabled={!isValid || isLoading}
				>
					{isLoading ? (
						<ActivityIndicator color="#fff" size="small" />
					) : (
						<Text style={styles.submitText}>
							{t("screens.newOrganization.create")}
						</Text>
					)}
				</TouchableOpacity>
			</View>
		</Animated.View>
	);
};

export default OrganizationCreateView;

const styles = StyleSheet.create({
	container: {
		flex: 1,
	},
	content: {
		flex: 1,
		padding: 24,
	},
	iconWrapper: {
		width: 60,
		height: 60,
		borderRadius: 18,
		alignItems: "center",
		justifyContent: "center",
		marginBottom: 24,
	},
	title: {
		fontSize: 24,
		marginBottom: 8,
	},
	subtitle: {
		fontSize: 15,
		lineHeight: 22,
		marginBottom: 32,
	},
	fieldWrapper: {
		gap: 8,
	},
	label: {
		fontSize: 14,
		fontWeight: "700",
		marginLeft: 4,
	},
	input: {
		borderWidth: 1.5,
		borderRadius: 14,
		paddingHorizontal: 16,
		paddingVertical: 14,
		fontSize: 16,
	},
	errorText: {
		fontSize: 13,
		fontWeight: "600",
		marginTop: 4,
		marginLeft: 4,
	},
	footer: {
		flexDirection: "row",
		gap: 12,
		padding: 16,
		borderTopWidth: 1,
	},
	cancelButton: {
		flex: 1,
		paddingVertical: 16,
		borderRadius: 16,
		borderWidth: 1.5,
		alignItems: "center",
		justifyContent: "center",
	},
	cancelText: {
		fontSize: 15,
		fontWeight: "700",
	},
	submitButton: {
		flex: 2,
		paddingVertical: 16,
		borderRadius: 16,
		alignItems: "center",
		justifyContent: "center",
	},
	submitText: {
		fontSize: 16,
		fontWeight: "800",
		color: "#fff",
	},
});
