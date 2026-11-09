import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import { StyleSheet, TouchableOpacity, View } from "react-native";
import Text from "@/components/ui/text";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { useTheme } from "@/hooks/contexts/theme.context";

interface SignInUpButtonsProps {
	variant?: "horizontal" | "vertical";
	size?: "small" | "medium" | "large";
}

export const SignInUpButtons = ({
	variant = "horizontal",
	size = "medium",
}: SignInUpButtonsProps) => {
	const { colors } = useTheme();
	const { t } = useTranslation();
	const { showAuthModal } = useAuth();
	const styles = makeStyles(colors, variant, size);

	const handleSignIn = () => {
		showAuthModal();
	};

	// Straight to sign-up: `showAuthModal` is the sign-in screen, which is where
	// "Create account" used to land too.
	const handleSignUp = () => {
		router.push("/signup");
	};

	return (
		<View style={styles.container}>
			<TouchableOpacity
				style={[styles.button, styles.signUpButton]}
				onPress={handleSignUp}
				activeOpacity={0.8}
			>
				<Text style={styles.signUpButtonText}>
					{t("screens.signup.createAccount")}
				</Text>
			</TouchableOpacity>
			<TouchableOpacity
				style={[styles.button, styles.signInButton]}
				onPress={handleSignIn}
				activeOpacity={0.8}
			>
				<Text style={styles.signInButtonText}>
					{t("screens.signup.signIn")}
				</Text>
			</TouchableOpacity>
		</View>
	);
};

const makeStyles = (
	colors: ReturnType<typeof useTheme>["colors"],
	variant: "horizontal" | "vertical",
	size: "small" | "medium" | "large",
) => {
	const sizeStyles = {
		small: {
			paddingHorizontal: 16,
			paddingVertical: 8,
			minWidth: 100,
			fontSize: 13,
		},
		medium: {
			paddingHorizontal: 24,
			paddingVertical: 12,
			minWidth: 120,
			fontSize: 15,
		},
		large: {
			paddingHorizontal: 32,
			paddingVertical: 16,
			minWidth: 140,
			fontSize: 16,
		},
	};

	const currentSize = sizeStyles[size];

	return StyleSheet.create({
		container: {
			flexDirection: variant === "horizontal" ? "row" : "column",
			gap: variant === "horizontal" ? 12 : 8,
			alignItems: "center",
		},
		button: {
			borderRadius: 10,
			alignItems: "center",
			justifyContent: "center",
			paddingHorizontal: currentSize.paddingHorizontal,
			paddingVertical: currentSize.paddingVertical,
			minWidth: currentSize.minWidth,
		},
		signUpButton: {
			backgroundColor: "#2563eb",
		},
		signUpButtonText: {
			color: "#ffffff",
			fontSize: currentSize.fontSize,
			fontWeight: "600",
		},
		signInButton: {
			borderWidth: 1.5,
			borderColor: "#2563eb",
		},
		signInButtonText: {
			color: "#2563eb",
			fontSize: currentSize.fontSize,
			fontWeight: "600",
		},
	});
};
