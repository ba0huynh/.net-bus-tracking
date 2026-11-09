import { router } from "expo-router";
import { FlaskConical, LogIn, LogOut } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import env from "@/../env";
import Screen from "@/components/layout/screen";
import ModeSwitcher from "@/components/navigation/mode-switcher";
import Badge from "@/components/ui/badge";
import Button from "@/components/ui/button";
import Card from "@/components/ui/card";
import Segmented from "@/components/ui/segmented";
import { Switch } from "@/components/ui/switch";
import Text from "@/components/ui/text";
import { signOut, useSession, useUpdateMe } from "@/features/auth/session";
import { type ThemeMode, useTheme } from "@/hooks/contexts/theme.context";
import { type Language, saveLanguage } from "@/i18n";

/**
 * The account tab, the same on every side: who is signed in, the
 * account-type switch, and app preferences.
 */
export default function AccountView() {
	const { t, i18n } = useTranslation();
	const { colors, mode, setMode } = useTheme();
	const { user, isSignedIn } = useSession();
	const updateMe = useUpdateMe();

	const changeLanguage = async (language: Language) => {
		await saveLanguage(language);
		// Saved on the profile too, so it follows the user to other devices.
		if (isSignedIn && user?.preferredLanguage !== language) {
			updateMe.mutate({ preferredLanguage: language });
		}
	};

	return (
		<Screen title={t("nav.account")}>
			<Card style={styles.profile}>
				<View style={[styles.avatar, { backgroundColor: colors.primary }]}>
					<Text style={styles.avatarText}>
						{(user?.displayName ?? "?").trim().charAt(0).toUpperCase()}
					</Text>
				</View>
				<View style={{ flex: 1, gap: 4 }}>
					<Text style={styles.name}>
						{user?.displayName ?? t("account.guest")}
					</Text>
					<Text variant="muted" style={{ fontSize: 14 }}>
						{user?.email ?? t("account.guestHint")}
					</Text>
					{user ? (
						<View style={styles.roles}>
							{user.roles.map((r) => (
								<Badge
									key={r}
									label={t(`roles.${r}`, { defaultValue: r })}
									tone="primary"
								/>
							))}
							{user.status !== "Active" ? (
								<Badge label={user.status} tone="danger" />
							) : null}
						</View>
					) : null}
				</View>
			</Card>

			<Card style={{ gap: 10 }}>
				<Text style={styles.section}>{t("mode.title")}</Text>
				<Text variant="caption">{t("mode.hint")}</Text>
				<ModeSwitcher />
			</Card>

			<Card style={{ gap: 14 }}>
				<Text style={styles.section}>{t("account.preferences")}</Text>
				<View style={{ gap: 6 }}>
					<Text variant="label">{t("account.language")}</Text>
					<Segmented
						value={(i18n.language?.split("-")[0] as Language) ?? "vi"}
						onChange={(v) => void changeLanguage(v)}
						options={[
							{ value: "vi", label: "Tiếng Việt" },
							{ value: "en", label: "English" },
						]}
					/>
				</View>
				<View style={{ gap: 6 }}>
					<Text variant="label">{t("account.theme")}</Text>
					<Segmented<ThemeMode>
						value={mode}
						onChange={setMode}
						options={[
							{ value: "light", label: t("account.themeLight") },
							{ value: "dark", label: t("account.themeDark") },
						]}
					/>
				</View>
				{user ? (
					<View style={styles.row}>
						<View style={{ flex: 1 }}>
							<Text style={{ fontWeight: "700" }}>
								{t("account.notifications")}
							</Text>
							<Text variant="caption">{t("account.notificationsHint")}</Text>
						</View>
						<Switch
							checked={user.notificationsEnabled}
							onCheckedChange={(notificationsEnabled) =>
								updateMe.mutate({ notificationsEnabled })
							}
						/>
					</View>
				) : null}
			</Card>

			{env.USE_MOCK_API ? (
				<Card style={styles.mock}>
					<FlaskConical size={18} color={colors.warning} />
					<Text variant="muted" style={{ flex: 1, fontSize: 13 }}>
						{t("account.mockNotice")}
					</Text>
				</Card>
			) : null}

			{isSignedIn ? (
				<Button
					variant="outline"
					icon={<LogOut size={18} color={colors.danger} />}
					label={t("account.signOut")}
					textStyle={{ color: colors.danger }}
					onPress={() => void signOut()}
				/>
			) : (
				<Button
					icon={<LogIn size={18} color="#fff" />}
					label={t("account.signIn")}
					onPress={() => router.push("/signin")}
				/>
			)}
			<Text variant="caption" style={{ textAlign: "center" }}>
				{t("account.server", {
					url: env.USE_MOCK_API ? "mock" : env.API_URL || "—",
				})}
			</Text>
		</Screen>
	);
}

const styles = StyleSheet.create({
	profile: { flexDirection: "row", alignItems: "center", gap: 14 },
	avatar: {
		width: 56,
		height: 56,
		borderRadius: 28,
		alignItems: "center",
		justifyContent: "center",
	},
	avatarText: { color: "#fff", fontSize: 22, fontWeight: "800" },
	name: { fontSize: 18, fontWeight: "800" },
	roles: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
	section: { fontSize: 16, fontWeight: "800" },
	row: { flexDirection: "row", alignItems: "center", gap: 12 },
	mock: { flexDirection: "row", alignItems: "center", gap: 10 },
});
