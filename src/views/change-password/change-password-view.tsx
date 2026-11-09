import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { CheckCircle2, ChevronLeft, KeyRound, MailX } from "lucide-react-native";
import { useState } from "react";
import { KeyboardAvoidingView,  Pressable, ScrollView, StyleSheet} from "react-native";
import useResponsive from "@/hooks/responsive.hook";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import FormField from "@/components/form-field";
import LoadingScreen from "@/components/screens/Loading";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import type { AuthProvider } from "@/features/auth/api/auth.api.type";
import { useTheme } from "@/hooks/contexts/theme.context";
import useViewMode from "@/features/view-mode/view-mode.hook";
import usePlatform from "@/hooks/platform.hook";
import useTranslate from "@/hooks/translate.hook";
import useChangePasswordView, {
	MIN_PASSWORD_LENGTH } from "@/views/change-password/change-password-view.hook";

/** mm:ss for the code's remaining life. */
const formatCountdown = (seconds: number) => {
	const mins = Math.floor(seconds / 60);
	const secs = seconds % 60;
	return `${mins}:${secs.toString().padStart(2, "0")}`;
};

/** Centred icon + message, shared by the empty, failed and finished states. */
const Notice = ({
	icon,
	title,
	description,
	children }: {
	icon: React.ReactNode;
	title: string;
	description: string;
	children?: React.ReactNode;
}) => (
	<View surface="transparent" style={styles.notice}>
		{icon}
		<Text variant="subheading" style={styles.noticeTitle}>
			{title}
		</Text>
		<Text variant="muted" style={styles.noticeDescription}>
			{description}
		</Text>
		{children}
	</View>
);

const ChangePasswordView = () => {
	const { t } = useTranslate("view:changePassword.");
	const { colors, isDark } = useTheme();
	const { isIOS } = usePlatform();
	const insets = useSafeAreaInsets();
	const { isDesktop } = useResponsive();
	const { isEmployer } = useViewMode();

	const handleBack = () => {
		if (router.canGoBack()) {
			router.back();
		} else {
			router.replace(isEmployer ? "/employer/profile" : "/profile");
		}
	};

	const {
		status,
		isLoadingStatus,
		statusFailed,
		reload,
		isUnavailable,
		isDone,
		codeSent,
		secondsUntilExpiry,
		secondsUntilResend,
		isSendingCode,
		handleSendCode,
		currentPassword,
		setCurrentPassword,
		code,
		setCode,
		newPassword,
		setNewPassword,
		confirmPassword,
		setConfirmPassword,
		errors,
		formError,
		isSubmitting,
		handleSubmit } = useChangePasswordView();

	const [showCurrent, setShowCurrent] = useState(false);
	const [showNew, setShowNew] = useState(false);

	const eye = (visible: boolean) => (
		<Ionicons
			name={visible ? "eye-outline" : "eye-off-outline"}
			size={20}
			color={colors.textMuted}
		/>
	);

	// iOS gets the stack header from the root layout; Android has none, so the
	// heading clears the status bar itself.
	const headerPadding = isDesktop ? 16 : 16 + (isIOS ? 0 : insets.top);

	if (isLoadingStatus && !status) return <LoadingScreen />;

	if (statusFailed && !status) {
		return (
			<View style={[styles.container, { paddingTop: headerPadding }]}>
				<View surface="transparent" style={styles.desktopWrap}>
				<Notice
					icon={<KeyRound size={34} color={colors.textMuted} />}
					title={t("loadFailedTitle")}
					description={t("loadFailedDescription")}
				>
					<Button
						variant="outline"
						label={t("retry")}
						onPress={reload}
						style={styles.noticeButton}
					/>
				</Notice>
				</View>
			</View>
		);
	}

	if (isDone) {
		return (
			<View style={[styles.container, { paddingTop: headerPadding }]}>
				<View surface="transparent" style={styles.desktopWrap}>
				<Notice
					icon={<CheckCircle2 size={38} color={colors.success} />}
					title={t("successTitle")}
					description={t("successDescription")}
				>
					<Button
						label={t("done")}
						onPress={handleBack}
						style={styles.noticeButton}
					/>
				</Notice>
				</View>
			</View>
		);
	}

	if (isUnavailable) {
		return (
			<View style={[styles.container, { paddingTop: headerPadding }]}>
				<View surface="transparent" style={styles.desktopWrap}>
				<Notice
					icon={<MailX size={34} color={colors.textMuted} />}
					title={t("unavailableTitle")}
					description={t("unavailableDescription")}
				/>
				</View>
			</View>
		);
	}

	const hasPassword = !!status?.hasPassword;
	const codeLength = status?.codeLength ?? 6;
	const providerLabel = (status?.providers ?? [])
		.map((p: AuthProvider) => t(`providers.${p}`))
		.join(", ");
	const isCodeExpired = secondsUntilExpiry === 0;

	return (
		<KeyboardAvoidingView
			style={styles.flex}
			behavior={isIOS ? "padding" : undefined}
		>
			<ScrollView
				style={styles.flex}
				contentContainerStyle={[
					styles.content,
					{ paddingTop: headerPadding, paddingBottom: insets.bottom + 32 },
				]}
				keyboardShouldPersistTaps="handled"
			>
				{isDesktop && (
					<View surface="transparent" style={styles.desktopHeader}>
						<Pressable
							onPress={handleBack}
							accessibilityRole="button"
							accessibilityLabel={t("common:cancel", { defaultValue: "Quay lại" })}
							style={styles.backBtn}
						>
							<ChevronLeft size={24} color={colors.primary} />
						</Pressable>
						<Text style={[styles.desktopHeaderTitle, { color: colors.text }]}>
							{hasPassword ? t("headingChange") : t("headingSet")}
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
								: colors.primarySubtle },
					]}
				>
					<KeyRound size={26} color={colors.primary} />
				</View>

				<Text variant="heading" style={styles.title}>
					{hasPassword ? t("headingChange") : t("headingSet")}
				</Text>
				<Text variant="muted" style={styles.subtitle}>
					{hasPassword
						? t("subtitleChange")
						: t("subtitleSet", { providers: providerLabel })}
				</Text>

				<View surface="transparent" style={styles.form}>
					{hasPassword ? (
						<FormField
							label={t("currentPassword")}
							errorMessage={errors.currentPassword}
							required
						>
							<Input
								placeholder={t("currentPasswordPlaceholder")}
								value={currentPassword}
								onChangeText={setCurrentPassword}
								secureTextEntry={!showCurrent}
								autoCapitalize="none"
								autoComplete="current-password"
								rightIcon={eye(showCurrent)}
								onRightIconPress={() => setShowCurrent(!showCurrent)}
							/>
						</FormField>
					) : (
						<View surface="transparent" style={styles.codeBlock}>
							<View
								surface="transparent"
								style={[
									styles.emailCard,
									{
										backgroundColor: colors.surface,
										borderColor: colors.border },
								]}
							>
								<Text variant="muted" style={styles.emailLabel}>
									{t("codeGoesTo")}
								</Text>
								<Text style={[styles.emailValue, { color: colors.text }]}>
									{status?.email}
								</Text>
							</View>

							{!codeSent ? (
								<Button
									variant="outline"
									label={t("sendCode")}
									loading={isSendingCode}
									onPress={handleSendCode}
								/>
							) : (
								<>
									<FormField
										label={t("code", { length: codeLength })}
										errorMessage={errors.code}
										required
									>
										<Input
											placeholder={"0".repeat(codeLength)}
											value={code}
											onChangeText={setCode}
											keyboardType="number-pad"
											maxLength={codeLength}
											// Only the OS's own email autofill should ever reach
											// this field.
											autoComplete="one-time-code"
											textContentType="oneTimeCode"
										/>
									</FormField>

									<View surface="transparent" style={styles.codeMeta}>
										<Text
											variant="muted"
											style={[
												styles.codeMetaText,
												isCodeExpired && { color: colors.danger },
											]}
										>
											{isCodeExpired
												? t("codeExpired")
												: secondsUntilExpiry !== null
													? t("expiresIn", {
															time: formatCountdown(secondsUntilExpiry) })
													: t("codeSent")}
										</Text>
										<Button
											variant="link"
											size="sm"
											label={
												secondsUntilResend > 0
													? t("resendIn", { seconds: secondsUntilResend })
													: t("resend")
											}
											disabled={secondsUntilResend > 0}
											loading={isSendingCode}
											onPress={handleSendCode}
										/>
									</View>
									<Text variant="muted" style={styles.resendWarning}>
										{t("resendWarning")}
									</Text>
								</>
							)}
						</View>
					)}

					{/* The new password is pointless without a way to prove identity, so
              it waits until the code has actually been sent. */}
					{(hasPassword || codeSent) && (
						<>
							<FormField
								label={t("newPassword")}
								errorMessage={errors.newPassword}
								required
							>
								<Input
									placeholder={t("newPasswordPlaceholder", {
										min: MIN_PASSWORD_LENGTH })}
									value={newPassword}
									onChangeText={setNewPassword}
									secureTextEntry={!showNew}
									autoCapitalize="none"
									autoComplete="new-password"
									rightIcon={eye(showNew)}
									onRightIconPress={() => setShowNew(!showNew)}
								/>
							</FormField>

							<FormField
								label={t("confirmPassword")}
								errorMessage={errors.confirmPassword}
								required
							>
								<Input
									placeholder={t("confirmPasswordPlaceholder")}
									value={confirmPassword}
									onChangeText={setConfirmPassword}
									secureTextEntry={!showNew}
									autoCapitalize="none"
									autoComplete="new-password"
									returnKeyType="done"
									onSubmitEditing={handleSubmit}
								/>
							</FormField>

							{formError && (
								<Text style={[styles.formError, { color: colors.danger }]}>
									{formError}
								</Text>
							)}

							<Button
								label={hasPassword ? t("submitChange") : t("submitSet")}
								loading={isSubmitting}
								onPress={handleSubmit}
								style={styles.submit}
							/>
						</>
					)}

					{formError && !hasPassword && !codeSent && (
						<Text style={[styles.formError, { color: colors.danger }]}>
							{formError}
						</Text>
					)}
				</View>
				</View>
			</ScrollView>
		</KeyboardAvoidingView>
	);
};

export default ChangePasswordView;

const styles = StyleSheet.create({
	flex: { flex: 1 },
	container: { flex: 1, paddingHorizontal: 24 },
	content: { paddingHorizontal: 24, gap: 0 },
	desktopHeader: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		width: "100%",
		maxWidth: 680,
		alignSelf: "center",
		marginBottom: 16 },
	desktopHeaderTitle: {
		fontSize: 18,
		fontWeight: "700" },
	backBtn: {
		width: 40,
		height: 40,
		borderRadius: 20,
		alignItems: "center",
		justifyContent: "center" },
	desktopWrap: {
		width: "100%",
		maxWidth: 680,
		alignSelf: "center" },

	iconWrapper: {
		width: 56,
		height: 56,
		borderRadius: 18,
		alignItems: "center",
		justifyContent: "center",
		marginBottom: 20 },
	title: { fontSize: 24, marginBottom: 8 },
	subtitle: { fontSize: 15, lineHeight: 22, marginBottom: 28 },

	form: { gap: 18 },
	codeBlock: { gap: 14 },
	emailCard: {
		borderWidth: 1,
		borderRadius: 14,
		paddingHorizontal: 16,
		paddingVertical: 12,
		gap: 2 },
	emailLabel: {
		fontSize: 12,
		fontWeight: "600",
		textTransform: "uppercase",
		letterSpacing: 0.5 },
	emailValue: { fontSize: 15, fontWeight: "700" },
	codeMeta: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		gap: 12 },
	codeMetaText: { fontSize: 13, fontWeight: "600" },
	resendWarning: { fontSize: 12, lineHeight: 17, marginTop: -8 },

	formError: { fontSize: 13, fontWeight: "600" },
	submit: { marginTop: 6 },

	notice: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		gap: 10,
		paddingHorizontal: 8 },
	noticeTitle: { fontWeight: "700", textAlign: "center" },
	noticeDescription: { fontSize: 14, lineHeight: 20, textAlign: "center" },
	noticeButton: { marginTop: 12, minWidth: 160 } });
