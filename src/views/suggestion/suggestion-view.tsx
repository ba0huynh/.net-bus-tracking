import * as Application from "expo-application";
import { router } from "expo-router";
import { Lightbulb } from "lucide-react-native";
import { useState } from "react";
import {
	KeyboardAvoidingView,
	Platform,
	ScrollView,
	StyleSheet,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import env from "@/../env";
import DesktopBackBar from "@/components/desktop-back-bar";
import LoginPromptScreen from "@/components/screens/LoginPrompt";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { useTheme } from "@/hooks/contexts/theme.context";
import usePlatform from "@/hooks/platform.hook";
import useTranslate from "@/hooks/translate.hook";
import api from "@/utils/api";

/** Same ceiling as the endpoint, so the field stops where the server would. */
const CONTENT_MAX = 5000;

/**
 * Tell us what would make the app better.
 *
 * Signed-in only: every suggestion carries who sent it, so it can be followed
 * up. Nothing here reports a failure itself — utils/api shows the server's
 * message, thanks or refusal, as a toast.
 */
export default function SuggestionView() {
	const { t } = useTranslate("view:suggestion.");
	const { colors, isDark } = useTheme();
	const { isIOS } = usePlatform();
	const insets = useSafeAreaInsets();
	const {
		state: { auth },
	} = useAuth();

	const [content, setContent] = useState("");
	const [isSubmitting, setIsSubmitting] = useState(false);

	if (!auth) return <LoginPromptScreen />;

	const handleSubmit = async () => {
		const trimmed = content.trim();
		if (!trimmed || isSubmitting) return;
		setIsSubmitting(true);
		try {
			const res = await api.fetch(`${env.API_URL}/suggestions`, {
				method: "POST",
				body: {
					content: trimmed,
					platform: Platform.OS,
					appVersion: Application.nativeApplicationVersion ?? undefined,
				},
			});
			// Leaves the text in place when it did not go through, so nothing typed
			// is lost to a retry.
			if (res.ok) router.back();
		} catch {
			// The toast from utils/api is the report; there is nothing to add.
		} finally {
			setIsSubmitting(false);
		}
	};

	return (
		<KeyboardAvoidingView
			style={styles.flex}
			behavior={isIOS ? "padding" : undefined}
		>
			<DesktopBackBar />
			<ScrollView
				style={styles.flex}
				contentContainerStyle={[
					styles.content,
					{
						// iOS gets the stack header; Android clears the status bar itself.
						paddingTop: 16 + (isIOS ? 0 : insets.top),
						paddingBottom: insets.bottom + 32,
					},
				]}
				keyboardShouldPersistTaps="handled"
			>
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
					<Lightbulb size={26} color={colors.primary} />
				</View>

				<Text variant="heading" style={styles.title}>
					{t("title")}
				</Text>
				<Text variant="muted" style={styles.subtitle}>
					{t("subtitle")}
				</Text>

				<View surface="transparent" style={styles.form}>
					<Input
						placeholder={t("placeholder")}
						value={content}
						onChangeText={setContent}
						maxLength={CONTENT_MAX}
						editable={!isSubmitting}
						textarea={8}
						autoFocus
					/>
					<Text variant="muted" style={styles.counter}>
						{content.length}/{CONTENT_MAX}
					</Text>

					<Button
						label={t("submit")}
						loading={isSubmitting}
						disabled={!content.trim()}
						onPress={handleSubmit}
					/>

					<Text variant="muted" style={styles.note}>
						{t("note")}
					</Text>
				</View>
			</ScrollView>
		</KeyboardAvoidingView>
	);
}

const styles = StyleSheet.create({
	flex: { flex: 1 },
	content: { paddingHorizontal: 20 },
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
	form: { marginTop: 24, gap: 12 },
	counter: { fontSize: 12, textAlign: "right" },
	note: { fontSize: 12, lineHeight: 18, textAlign: "center" },
});
