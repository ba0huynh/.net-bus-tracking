import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { UserPlus } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Animated, StyleSheet, TouchableOpacity } from "react-native";
import FormField from "@/components/form-field";
import { ConfirmModal } from "@/components/modals/Confirm";
import Section from "@/components/section";
import { Button } from "@/components/ui/button";
import Image from "@/components/ui/image";
import { Input } from "@/components/ui/input";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useTheme } from "@/hooks/contexts/theme.context";
import EmailVerificationModal from "@/views/auth/components/EmailVerificationModal";
import SocialAuthButtons from "@/views/auth/components/SocialAuthButtons";
import TermAndCondition from "@/views/auth/components/TermAndCondition";
import useSignupForm from "@/views/auth/signup/signup-view.hook";
import AuthSection from "../components/auth-section";

export default function SignUpView() {
	const { t } = useTranslation();
	const { colors, isDark } = useTheme();
	const [showPassword, setShowPassword] = useState(false);
	const [showConfirmPassword, setShowConfirmPassword] = useState(false);

	const {
		errors,
		isSubmiting,
		getStrengthColor,
		form,
		handleVerifyEmailAction,
		handleChange,
		handleSubmit,
		checkPasswordStrength,
		showEmailVerification,
		passwordStrength,
		setModalKind,
		modalKind,
		alertMessage,
	} = useSignupForm();

	return (
		<AuthSection>
			{/* Header */}
			<View surface="transparent" style={styles.header}>
				<View
					surface="transparent"
					style={[
						styles.logoContainer,
						{
							backgroundColor: isDark
								? colors.primary + "20"
								: colors.primary + "15",
						},
					]}
				>
					<Image
						source={require("@/../assets/icons/logo-mark.png")}
						style={styles.logoSmall}
					/>
				</View>
				<Text variant="heading" style={styles.title}>
					{t("screens.signup.createAccount")}
				</Text>
				<Text variant="muted" style={styles.subtitle}>
					{t("screens.signup.signUpToGetStarted")}
				</Text>
			</View>

			{/* Form */}
			<View surface="transparent" style={styles.form}>
				<View style={{ gap: 12 }}>
					<FormField
						label={t("screens.signup.fullNameLabel")}
						errorMessage={errors.name}
					>
						<Input
							placeholder={t("screens.signup.fullNamePlaceholder")}
							value={form.name}
							onChangeText={(text) => handleChange("name", text)}
							autoCapitalize="words"
							leftIcon={
								<Ionicons
									name="person-outline"
									size={20}
									color={colors.textMuted}
								/>
							}
						/>
					</FormField>

					<FormField
						label={t("screens.signup.emailLabel")}
						errorMessage={errors.email}
					>
						<Input
							placeholder={t("screens.signup.emailPlaceholder")}
							value={form.email}
							onChangeText={(text) => handleChange("email", text)}
							keyboardType="email-address"
							autoCapitalize="none"
							leftIcon={
								<Ionicons
									name="mail-outline"
									size={20}
									color={colors.textMuted}
								/>
							}
						/>
					</FormField>

					<FormField
						label={t("screens.signup.passwordLabel")}
						errorMessage={errors.password}
					>
						<Input
							placeholder={t("screens.signup.passwordPlaceholder")}
							value={form.password}
							onChangeText={(text) => {
								handleChange("password", text);
								checkPasswordStrength(text);
							}}
							secureTextEntry={!showPassword}
							leftIcon={
								<Ionicons
									name="lock-closed-outline"
									size={20}
									color={colors.textMuted}
								/>
							}
							rightIcon={
								<TouchableOpacity
									onPress={() => setShowPassword(!showPassword)}
								>
									<Ionicons
										name={showPassword ? "eye-outline" : "eye-off-outline"}
										size={20}
										color={colors.textMuted}
									/>
								</TouchableOpacity>
							}
						/>
					</FormField>

					{form.password.length > 0 && (
						<View surface="transparent" style={styles.passwordStrength}>
							<View
								surface="transparent"
								style={[styles.strengthBar, { backgroundColor: colors.border }]}
							>
								<Animated.View
									style={[
										styles.strengthFill,
										{
											width: `${(passwordStrength / 5) * 100}%`,
											backgroundColor: getStrengthColor(),
										},
									]}
								/>
							</View>
							<Text
								style={[styles.strengthText, { color: getStrengthColor() }]}
							>
								{t(
									`screens.signup.${["weak", "weak", "weak", "fair", "good", "strong"][passwordStrength]}`,
								)}{" "}
								{t("screens.signup.password")}
							</Text>
						</View>
					)}

					<FormField
						label={t("screens.signup.confirmPasswordLabel")}
						errorMessage={errors.confirmPassword}
					>
						<Input
							placeholder={t("screens.signup.confirmPasswordPlaceholder")}
							value={form.confirmPassword}
							onChangeText={(text) => handleChange("confirmPassword", text)}
							secureTextEntry={!showConfirmPassword}
							leftIcon={
								<Ionicons
									name="lock-closed-outline"
									size={20}
									color={colors.textMuted}
								/>
							}
							rightIcon={
								<TouchableOpacity
									onPress={() => setShowConfirmPassword(!showConfirmPassword)}
								>
									<Ionicons
										name={
											showConfirmPassword ? "eye-outline" : "eye-off-outline"
										}
										size={20}
										color={colors.textMuted}
									/>
								</TouchableOpacity>
							}
						/>
					</FormField>

					{form.confirmPassword.length > 0 && (
						<View surface="transparent" style={styles.matchIndicator}>
							<View surface="transparent" style={styles.matchRow}>
								<Ionicons
									name={
										form.password === form.confirmPassword
											? "checkmark-circle"
											: "close-circle"
									}
									size={16}
									color={
										form.password === form.confirmPassword
											? colors.success
											: colors.danger
									}
								/>
								<Text
									style={[
										styles.matchText,
										{
											color:
												form.password === form.confirmPassword
													? colors.success
													: colors.danger,
										},
									]}
								>
									{form.password === form.confirmPassword
										? t("screens.signup.passwordsMatch")
										: t("screens.signup.passwordsDontMatch")}
								</Text>
							</View>
						</View>
					)}
				</View>

				<Button
					label={
						isSubmiting
							? t("screens.signup.creatingAccount")
							: t("screens.signup.createAccountButton")
					}
					onPress={() => handleSubmit()}
					loading={isSubmiting}
					style={styles.signUpButton}
				/>
				{modalKind === "error" && (
					<ConfirmModal
						visible={true}
						title={alertMessage}
						description=""
						confirmLabel={t("screens.signup.errorModalOk")}
						onConfirm={() => setModalKind(null)}
						onCancel={() => setModalKind(null)}
					/>
				)}
			</View>

			<TermAndCondition />

			{/* Divider */}
			<View surface="transparent" style={styles.divider}>
				<View
					surface="transparent"
					style={[styles.dividerLine, { backgroundColor: colors.border }]}
				/>
				<Text variant="muted" style={styles.dividerText}>
					{t("screens.signup.orContinueWith")}
				</Text>
				<View
					surface="transparent"
					style={[styles.dividerLine, { backgroundColor: colors.border }]}
				/>
			</View>

			<SocialAuthButtons />

			{/* Footer */}
			<View surface="transparent" style={styles.footer}>
				<Text variant="muted" style={styles.footerText}>
					{t("screens.signup.alreadyHaveAccount")}{" "}
					<Text
						style={[styles.signInText, { color: colors.primary }]}
						onPress={() => router.replace("/signin")}
					>
						{t("screens.signup.signIn")}
					</Text>
				</Text>
			</View>

			<EmailVerificationModal
				visible={!!showEmailVerification}
				onClose={handleVerifyEmailAction}
				email={showEmailVerification}
			/>
		</AuthSection>
	);
}

const styles = StyleSheet.create({
	header: {
		alignItems: "center",
		marginBottom: 40,
	},
	logoContainer: {
		width: 80,
		height: 80,
		borderRadius: 20,
		justifyContent: "center",
		alignItems: "center",
		marginBottom: 24,
	},
	logoSmall: {
		width: 45,
		height: 45,
	},
	title: {
		fontSize: 28,
		textAlign: "center",
		marginBottom: 8,
		fontWeight: "800",
	},
	subtitle: {
		fontSize: 16,
		textAlign: "center",
	},
	form: {
		marginBottom: 24,
	},
	matchRow: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
	},
	matchText: {
		fontSize: 12,
		fontWeight: "600",
	},
	signUpButton: {
		marginTop: 16,
		marginBottom: 16,
		height: 56,
	},
	passwordStrength: {
		paddingHorizontal: 4,
	},
	strengthBar: {
		height: 6,
		borderRadius: 3,
		marginBottom: 8,
		overflow: "hidden",
	},
	strengthFill: {
		height: "100%",
		borderRadius: 3,
	},
	strengthText: {
		fontSize: 12,
		fontWeight: "700",
	},
	matchIndicator: {
		paddingHorizontal: 4,
	},
	footer: {
		alignItems: "center",
		marginTop: 16,
		paddingBottom: 20,
	},
	footerText: {
		fontSize: 14,
		fontWeight: "500",
	},
	signInText: {
		fontWeight: "700",
	},
	divider: {
		flexDirection: "row",
		alignItems: "center",
		marginVertical: 24,
	},
	dividerLine: {
		flex: 1,
		height: 1,
	},
	dividerText: {
		paddingHorizontal: 16,
		fontSize: 13,
		fontWeight: "500",
	},
});
