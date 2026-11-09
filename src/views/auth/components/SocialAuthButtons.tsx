import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, StyleSheet, TouchableOpacity } from "react-native";

import Text from "@/components/ui/text";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { useTheme } from "@/hooks/contexts/theme.context";

const SocialAuthButtons = () => {
	const { t } = useTranslation();
	const { signInWithGoogle, signInWithApple } = useAuth();
	const { colors } = useTheme();
	const [isGoogleLoading, setIsGoogleLoading] = useState(false);
	const [isAppleLoading, setIsAppleLoading] = useState(false);

	const handleGoogleSignIn = async () => {
		if (isGoogleLoading) return;
		setIsGoogleLoading(true);
		try {
			await signInWithGoogle();
		} catch (error) {
			console.error("Google Sign-In Error:", error);
		} finally {
			setIsGoogleLoading(false);
		}
	};

	const handleAppleSignIn = async () => {
		if (isAppleLoading) return;
		setIsAppleLoading(true);
		try {
			await signInWithApple();
		} catch (error) {
			console.error("Apple Sign-In Error:", error);
		} finally {
			setIsAppleLoading(false);
		}
	};

	return (
		<>
			{/* Google */}
			<TouchableOpacity
				onPress={handleGoogleSignIn}
				disabled={isGoogleLoading}
				activeOpacity={0.7}
				style={[
					styles.socialButton,
					{ backgroundColor: colors.surface, borderColor: colors.border },
					isGoogleLoading && styles.socialButtonDisabled,
				]}
			>
				{isGoogleLoading ? (
					<ActivityIndicator size="small" color={colors.primary} />
				) : (
					<Ionicons name="logo-google" size={20} color={colors.text} />
				)}
				<Text style={[styles.socialButtonText, { color: colors.text }]}>
					{isGoogleLoading
						? t("screens.signin.signingIn")
						: t("screens.signin.continueWithGoogle")}
				</Text>
			</TouchableOpacity>

			{/* Apple — consistent custom button on both iOS and Android */}
			<TouchableOpacity
				onPress={handleAppleSignIn}
				disabled={isAppleLoading}
				activeOpacity={0.7}
				style={[
					styles.socialButton,
					{ backgroundColor: "#000", borderColor: "#000" },
					isAppleLoading && styles.socialButtonDisabled,
				]}
			>
				{isAppleLoading ? (
					<ActivityIndicator size="small" color="#fff" />
				) : (
					<Ionicons name="logo-apple" size={20} color="#fff" />
				)}
				<Text style={[styles.socialButtonText, { color: "#fff" }]}>
					{isAppleLoading
						? t("screens.signin.signingIn")
						: t("screens.signin.continueWithApple")}
				</Text>
			</TouchableOpacity>
		</>
	);
};

export default SocialAuthButtons;

const styles = StyleSheet.create({
	socialButton: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		borderRadius: 12,
		height: 56,
		marginBottom: 12,
		borderWidth: 1.5,
		paddingHorizontal: 16,
		gap: 12,
	},
	socialButtonDisabled: {
		opacity: 0.6,
	},
	socialButtonText: {
		fontSize: 16,
		fontWeight: "600",
	},
});
