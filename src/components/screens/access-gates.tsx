import { router } from "expo-router";
import { Lock, LogIn } from "lucide-react-native";
import { type ReactNode, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import Screen from "@/components/layout/screen";
import { Loading } from "@/components/query-state";
import Button from "@/components/ui/button";
import Text from "@/components/ui/text";
import {
	type AccountMode,
	useAccountModeStore,
} from "@/features/account-mode/account-mode.store";
import useAccountMode, {
	availableModes,
} from "@/features/account-mode/use-account-mode";
import { useSession } from "@/features/auth/session";
import { useTheme } from "@/hooks/contexts/theme.context";

export function SignInPrompt({ message }: { message?: string }) {
	const { t } = useTranslation();
	const { colors } = useTheme();
	return (
		<View style={styles.box}>
			<View style={[styles.icon, { backgroundColor: colors.primarySubtle }]}>
				<LogIn size={28} color={colors.primary} />
			</View>
			<Text style={styles.title}>{t("auth.signInRequired")}</Text>
			<Text variant="muted" style={styles.text}>
				{message ?? t("auth.signInRequiredHint")}
			</Text>
			<Button
				label={t("account.signIn")}
				onPress={() => router.push("/signin")}
			/>
		</View>
	);
}

/** Content for signed-in users only; guests get the sign-in prompt. */
export function RequireSignIn({
	children,
	message,
}: {
	children: ReactNode;
	message?: string;
}) {
	const { isSignedIn, isLoading } = useSession();
	if (isLoading) return <Loading />;
	if (!isSignedIn) return <SignInPrompt message={message} />;
	return <>{children}</>;
}

/**
 * Wraps the driver and admin sides. A guest is asked to sign in; a user
 * without the role is told so and offered the passenger side — the server
 * would refuse every request anyway (403).
 */
export function RequireMode({
	mode,
	children,
}: {
	mode: AccountMode;
	children: ReactNode;
}) {
	const { t } = useTranslation();
	const { colors } = useTheme();
	const { user, isLoading } = useSession();
	const { switchTo } = useAccountMode();
	const allowed = !!user && availableModes(user).includes(mode);

	// Opened by link or bookmark rather than the switch: this side is now the
	// current one, so the sidebar and the account tab agree with the screen.
	useEffect(() => {
		if (allowed && useAccountModeStore.getState().mode !== mode) {
			useAccountModeStore.getState().setMode(mode);
		}
	}, [allowed, mode]);

	if (isLoading) return <Loading />;
	if (!user) {
		return (
			<Screen title={t(`mode.${mode}`)} scroll={false}>
				<SignInPrompt message={t(`auth.${mode}SignInHint`)} />
			</Screen>
		);
	}
	if (!availableModes(user).includes(mode)) {
		return (
			<Screen title={t(`mode.${mode}`)} scroll={false}>
				<View style={styles.box}>
					<View style={[styles.icon, { backgroundColor: colors.dangerSubtle }]}>
						<Lock size={28} color={colors.danger} />
					</View>
					<Text style={styles.title}>{t("auth.noAccess")}</Text>
					<Text variant="muted" style={styles.text}>
						{t(`auth.${mode}NoAccess`)}
					</Text>
					<Button
						variant="outline"
						label={t("auth.backToPassenger")}
						onPress={() => switchTo("passenger")}
					/>
				</View>
			</Screen>
		);
	}
	return <>{children}</>;
}

const styles = StyleSheet.create({
	box: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
		padding: 24,
		gap: 12,
	},
	icon: {
		width: 64,
		height: 64,
		borderRadius: 32,
		alignItems: "center",
		justifyContent: "center",
	},
	title: { fontSize: 18, fontWeight: "800", textAlign: "center" },
	text: { textAlign: "center", maxWidth: 360 },
});
