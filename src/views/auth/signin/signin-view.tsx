import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { LogIn } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, TouchableOpacity } from "react-native";
import { shadow } from "@/common/styles/shadow";
import FormField from "@/components/form-field";
import Section from "@/components/section";
import Image from "@/components/ui/image";
import { Input } from "@/components/ui/input";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useTheme } from "@/hooks/contexts/theme.context";
import SocialAuthButtons from "@/views/auth/components/SocialAuthButtons";
import TermAndCondition from "@/views/auth/components/TermAndCondition";
import useSigninView from "@/views/auth/signin/signin-view.hook";
import AuthSection from "../components/auth-section";

export default function SignInView() {
	const { colors } = useTheme();
	const { t } = useTranslation();
	const [showPassword, setShowPassword] = useState(false);
	const {
		handleChange,
		errors,
		form: { email, password },
		handleSubmit,
		isSubmiting,
	} = useSigninView();

	return (
		<AuthSection>
			{/* Header */}
			<View surface="transparent" style={styles.header}>
				<View
					surface="transparent"
					style={[
						styles.logoContainer,
						{ backgroundColor: colors.primary + "15" },
					]}
				>
					<Image
						source={require("@/../assets/icons/logo-mark.png")}
						style={styles.logoSmall}
					/>
				</View>
				<Text variant="heading" style={styles.title}>
					{t("screens.signin.welcomeBack")}
				</Text>
				<Text variant="muted" style={styles.subtitle}>
					{t("screens.signin.signInToContinue")}
				</Text>
			</View>

			{/* Form */}
			<View surface="transparent" style={styles.form}>
				<View style={{ gap: 12 }}>
					<FormField
						label={t("screens.signin.emailLabel")}
						errorMessage={errors.email}
					>
						<Input
							placeholder={t("screens.signin.emailPlaceholder")}
							value={email}
							onChangeText={(t) => handleChange("email", t)}
							keyboardType="email-address"
							autoCapitalize="none"
							// Said outright rather than left for iOS to guess. With autocorrect
							// on, each keystroke re-ran the guess and the keyboard swapped
							// between word suggestions and the saved-passwords bar — the
							// flicker. As the sign-in username it keeps the passwords bar.
							autoCorrect={false}
							spellCheck={false}
							autoComplete="email"
							textContentType="username"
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
						label={t("screens.signin.passwordLabel")}
						errorMessage={errors.password}
					>
						<Input
							placeholder={t("screens.signin.passwordPlaceholder")}
							value={password}
							onChangeText={(t) => handleChange("password", t)}
							secureTextEntry={!showPassword}
							autoCapitalize="none"
							autoCorrect={false}
							autoComplete="current-password"
							textContentType="password"
							leftIcon={
								<Ionicons
									name="lock-closed-outline"
									size={20}
									color={colors.textMuted}
								/>
							}
							rightIcon={
								<Ionicons
									name={showPassword ? "eye-outline" : "eye-off-outline"}
									size={20}
									color={colors.textMuted}
								/>
							}
							onRightIconPress={() => setShowPassword(!showPassword)}
						/>
					</FormField>

					<TouchableOpacity style={styles.forgotPassword}>
						<Text variant="primary" style={styles.forgotPasswordText}>
							{t("screens.signin.forgotPassword")}
						</Text>
					</TouchableOpacity>
				</View>

				<TouchableOpacity
					style={[
						styles.signInButton,
						{
							backgroundColor: colors.primary,
							...shadow({
								color: colors.primary,
								offsetX: 0,
								offsetY: 4,
								opacity: 0.3,
								blur: 8,
								elevation: 5,
							}),
						},
						isSubmiting && styles.signInButtonLoading,
					]}
					onPress={handleSubmit}
					disabled={isSubmiting}
					activeOpacity={0.8}
				>
					<Text style={styles.signInButtonText}>
						{isSubmiting
							? t("screens.signin.signingIn")
							: t("screens.signin.signIn")}
					</Text>
				</TouchableOpacity>

				<TermAndCondition />
				<View surface="transparent" style={styles.divider}>
					<View
						surface="transparent"
						style={[styles.dividerLine, { backgroundColor: colors.border }]}
					/>
					<Text variant="muted" style={styles.dividerText}>
						{t("screens.signin.orContinueWith")}
					</Text>
					<View
						surface="transparent"
						style={[styles.dividerLine, { backgroundColor: colors.border }]}
					/>
				</View>

				<SocialAuthButtons />
			</View>

			{/* Footer */}
			<View surface="transparent" style={styles.footer}>
				<Text variant="muted" style={styles.footerText}>
					{t("screens.signin.dontHaveAccount")}{" "}
					<Text
						variant="primary"
						style={styles.signUpText}
						onPress={() => router.replace("/signup")}
					>
						{t("screens.signin.signUp")}
					</Text>
				</Text>
			</View>
		</AuthSection>
	);
}

const styles = StyleSheet.create({
	header: {
		alignItems: "center",
		marginBottom: 48,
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
		marginBottom: 8,
	},
	subtitle: {
		fontSize: 15,
		fontWeight: "400",
	},
	form: {
		marginBottom: 24,
	},
	forgotPassword: {
		alignSelf: "flex-end",
		marginBottom: 24,
		paddingVertical: 4,
	},
	forgotPasswordText: {
		fontSize: 14,
		fontWeight: "600",
	},
	signInButton: {
		borderRadius: 12,
		height: 56,
		justifyContent: "center",
		alignItems: "center",
		marginBottom: 16,
	},
	signInButtonLoading: {
		opacity: 0.7,
	},
	signInButtonText: {
		fontSize: 16,
		fontWeight: "700",
		color: "#fff",
		letterSpacing: 0.5,
	},
	divider: {
		flexDirection: "row",
		alignItems: "center",
		marginBottom: 24,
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
	footer: {
		alignItems: "center",
		marginTop: 16,
	},
	footerText: {
		fontSize: 14,
		fontWeight: "500",
	},
	signUpText: {
		fontWeight: "700",
	},
});
