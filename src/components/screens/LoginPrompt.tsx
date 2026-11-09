import { useTranslation } from "react-i18next";
import { StyleSheet } from "react-native";
// Import your selectors
import LanguageSelector from "@/components/LanguageSelector";
import MascotLoading from "@/components/mascot/mascot-loading";
import { SignInUpButtons } from "@/components/SignInUpButtons";
import ThemeSelector from "@/components/ThemeSelector";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { useViewModeStore, ViewModes } from "@/features/view-mode/view-mode.store";
import { useTheme } from "@/hooks/contexts/theme.context";
import Text from "../ui/text";
import View from "../ui/view";

/**
 * "You need to sign in for this."
 *
 * Checks that the session has actually settled before saying so. Screens reach
 * here by testing `!auth`, and `auth` is null for the whole of start-up — so on
 * a deep link, which renders the target screen while the session is still being
 * restored, a signed-in user was being told to sign in and pushed away from the
 * page they opened. Waiting costs a spinner for a moment; not waiting loses
 * them the link.
 */
export default function LoginPromptScreen() {
	const { t } = useTranslation();
	const { colors } = useTheme();
	const { state } = useAuth();
	// The copy is about the worker's schedule; an employer is signing in to post and manage.
	const isEmployer = useViewModeStore((s) => s.mode) === ViewModes.Employer;

	// While the saved session is being checked: the mascot, as on every other
	// loading state, rather than a bare spinner.
	if (state.isLoading)
		return (
			<View surface="background" style={styles.loading}>
				<MascotLoading title={t("screens.loading.loading")} />
			</View>
		);

	return (
		<View surface="background" style={styles.container}>
			{/* Settings Header Added Here */}
			<View surface="transparent" style={styles.headerControls}>
				<LanguageSelector />
				<ThemeSelector />
			</View>

			<View surface="transparent" style={styles.content}>
				<View
					surface="transparent"
					style={[
						styles.iconContainer,
						{ backgroundColor: colors.primarySubtle },
					]}
				>
					<Text style={styles.icon}>🔒</Text>
				</View>

				<Text variant="heading" style={styles.title}>
					{t("screens.loginPrompt.title")}
				</Text>

				<Text variant="muted" style={styles.description}>
					{t(
						isEmployer
							? "screens.loginPrompt.employerDescription"
							: "screens.loginPrompt.description",
					)}
				</Text>

				{/* Both ways in, as on the profile page: a new user has no account
            to sign in with. */}
				<SignInUpButtons variant="horizontal" />
			</View>
		</View>
	);
}

const styles = StyleSheet.create({
	loading: { flex: 1, justifyContent: "center" },
	container: {
		flex: 1,
		justifyContent: "center",
		alignItems: "center",
		padding: 24,
	},
	// Added to position selectors at the top
	headerControls: {
		position: "absolute",
		top: 50,
		right: 20,
		flexDirection: "row",
		gap: 12,
	},
	content: {
		width: "100%",
		maxWidth: 400,
		alignItems: "center",
	},
	// ... rest of your existing styles
	iconContainer: {
		width: 80,
		height: 80,
		borderRadius: 40,
		justifyContent: "center",
		alignItems: "center",
		marginBottom: 24,
	},
	icon: { fontSize: 40 },
	title: { marginBottom: 12, textAlign: "center" },
	description: {
		textAlign: "center",
		lineHeight: 24,
		marginBottom: 32,
		paddingHorizontal: 10,
	},
});
