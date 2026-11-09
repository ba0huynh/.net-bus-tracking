import { ArrowLeft, MailCheck, RefreshCw } from "lucide-react-native";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet } from "react-native";

import { Button } from "@/components/ui/button";
import ModalUI from "@/components/ui/modal";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { useTheme } from "@/hooks/contexts/theme.context";

interface EmailVerificationModalProps {
	visible: boolean;
	onClose: () => void;
	email: string;
}

const COOLDOWN_TIME = 60;

const EmailVerificationModal = ({
	visible,
	onClose,
	email,
}: EmailVerificationModalProps) => {
	const { t } = useTranslation();
	const { colors, isDark } = useTheme();
	const [countdown, setCountdown] = useState(0);
	const [isResending, setIsResending] = useState(false);
	const { handleEmail } = useAuth();
	useEffect(() => {
		if (countdown > 0) {
			setInterval(() => {
				setCountdown((prev) => prev - 1);
			}, 1000);
		}
	}, [countdown]);

	const handleResend = async () => {
		if (countdown > 0 || isResending) return;

		setIsResending(true);
		await handleEmail(email, "email-verification");
		setCountdown(COOLDOWN_TIME);
		setIsResending(false);
	};

	return (
		<ModalUI visible={visible} onVisibleChange={onClose} mode="fullscreen">
			<View surface="surface" style={styles.container}>
				{/* Header/Back Navigation */}
				<View surface="transparent" style={styles.header}>
					<Button
						variant="ghost"
						size="icon"
						onPress={onClose}
						icon={<ArrowLeft size={24} color={colors.text} />}
					/>
				</View>

				<View surface="transparent" style={styles.content}>
					{/* Icon Section */}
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
						<MailCheck size={64} color={colors.primary} />
					</View>

					{/* Text Section */}
					<Text variant="heading" style={styles.title}>
						{t("screens.verifyEmail.title", "Verify your email")}
					</Text>
					<Text variant="muted" style={styles.description}>
						{t(
							"screens.verifyEmail.description",
							"We've sent a verification link to",
						)}
						{"\n"}
						<Text style={[styles.emailText, { color: colors.primary }]}>
							{email}
						</Text>
					</Text>
					<Text variant="muted" style={styles.instruction}>
						{t(
							"screens.verifyEmail.instruction",
							"Please check your inbox (and spam folder) and click the link to activate your account.",
						)}
					</Text>
				</View>

				{/* Action Section */}
				<View surface="transparent" style={styles.footer}>
					<Button
						label={
							countdown > 0
								? `${t("screens.verifyEmail.resendIn", "Resend in")} ${countdown}s`
								: t(
										"screens.verifyEmail.resendBtn",
										"Resend verification email",
									)
						}
						onPress={handleResend}
						loading={isResending}
						disabled={countdown > 0}
						variant={countdown > 0 ? "secondary" : "default"}
						icon={countdown === 0 && <RefreshCw size={18} color="#fff" />}
						style={styles.resendButton}
					/>

					<Button
						variant="ghost"
						label={t(
							"screens.verifyEmail.alreadyVerified",
							"I've already verified",
						)}
						onPress={onClose}
						style={styles.closeButton}
					/>
				</View>
			</View>
		</ModalUI>
	);
};

const styles = StyleSheet.create({
	container: {
		flex: 1,
		paddingHorizontal: 24,
	},
	header: {
		paddingTop: 12,
		flexDirection: "row",
		alignItems: "center",
	},
	content: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		paddingBottom: 40,
	},
	iconWrapper: {
		width: 120,
		height: 120,
		borderRadius: 60,
		justifyContent: "center",
		alignItems: "center",
		marginBottom: 32,
	},
	title: {
		fontSize: 28,
		textAlign: "center",
		marginBottom: 16,
		fontWeight: "800",
	},
	description: {
		fontSize: 16,
		textAlign: "center",
		lineHeight: 24,
		marginBottom: 8,
	},
	emailText: {
		fontWeight: "700",
	},
	instruction: {
		fontSize: 14,
		textAlign: "center",
		paddingHorizontal: 20,
		marginTop: 16,
	},
	footer: {
		gap: 12,
		paddingBottom: 20,
	},
	resendButton: {
		height: 56,
	},
	closeButton: {
		height: 50,
	},
});

export default EmailVerificationModal;
