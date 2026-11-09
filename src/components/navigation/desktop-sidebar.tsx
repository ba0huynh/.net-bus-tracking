import { type Href, router, usePathname } from "expo-router";
import { BusFront, LogIn, LogOut } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, StyleSheet, View } from "react-native";
import Text from "@/components/ui/text";
import { isActive, NAVIGATION } from "@/features/account-mode/navigation";
import useAccountMode from "@/features/account-mode/use-account-mode";
import { signOut, useSession } from "@/features/auth/session";
import { useTheme } from "@/hooks/contexts/theme.context";
import ModeSwitcher from "./mode-switcher";

/**
 * Desktop web navigation, drawn once around the whole app by DesktopShell:
 * the brand, the account-type switch, the current side's pages and the
 * signed-in user.
 */
export default function DesktopSidebar() {
	const { t } = useTranslation();
	const { colors } = useTheme();
	const pathname = usePathname() || "/";
	const { mode } = useAccountMode();
	const { user } = useSession();

	return (
		<View
			style={[
				styles.sidebar,
				{ backgroundColor: colors.surface, borderRightColor: colors.border },
			]}
		>
			<View style={styles.brand}>
				<View style={[styles.logo, { backgroundColor: colors.primary }]}>
					<BusFront size={20} color="#fff" />
				</View>
				<Text style={styles.brandText}>{t("app.name")}</Text>
			</View>

			<ModeSwitcher compact />

			<ScrollView style={styles.nav} contentContainerStyle={{ gap: 4 }}>
				{NAVIGATION[mode].map((item) => {
					const active = isActive(item, pathname);
					return (
						<Pressable
							key={item.href}
							onPress={() => router.navigate(item.href as Href)}
							style={({ hovered }: { hovered?: boolean }) => [
								styles.item,
								active && { backgroundColor: colors.primarySubtle },
								!active && hovered && { backgroundColor: colors.background },
							]}
						>
							<item.Icon
								size={20}
								color={active ? colors.primary : colors.textMuted}
							/>
							<Text
								style={[
									styles.itemLabel,
									{ color: active ? colors.primary : colors.text },
								]}
							>
								{t(item.label)}
							</Text>
						</Pressable>
					);
				})}
			</ScrollView>

			<View style={[styles.footer, { borderTopColor: colors.border }]}>
				{user ? (
					<>
						<View style={{ flex: 1 }}>
							<Text style={styles.userName} numberOfLines={1}>
								{user.displayName}
							</Text>
							<Text variant="caption" numberOfLines={1}>
								{user.email}
							</Text>
						</View>
						<Pressable
							onPress={() => void signOut()}
							hitSlop={8}
							accessibilityLabel={t("account.signOut")}
						>
							<LogOut size={20} color={colors.textMuted} />
						</Pressable>
					</>
				) : (
					<Pressable
						style={styles.signIn}
						onPress={() => router.push("/signin")}
					>
						<LogIn size={18} color={colors.primary} />
						<Text style={{ color: colors.primary, fontWeight: "700" }}>
							{t("account.signIn")}
						</Text>
					</Pressable>
				)}
			</View>
		</View>
	);
}

const styles = StyleSheet.create({
	sidebar: {
		width: 264,
		height: "100%",
		borderRightWidth: StyleSheet.hairlineWidth,
		padding: 16,
		gap: 16,
	},
	brand: {
		flexDirection: "row",
		alignItems: "center",
		gap: 10,
		paddingVertical: 4,
	},
	logo: {
		width: 36,
		height: 36,
		borderRadius: 10,
		alignItems: "center",
		justifyContent: "center",
	},
	brandText: { fontSize: 18, fontWeight: "800" },
	nav: { flex: 1 },
	item: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		paddingVertical: 10,
		paddingHorizontal: 12,
		borderRadius: 10,
	},
	itemLabel: { fontSize: 15, fontWeight: "700" },
	footer: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		paddingTop: 12,
		borderTopWidth: StyleSheet.hairlineWidth,
	},
	userName: { fontSize: 14, fontWeight: "700" },
	signIn: { flexDirection: "row", alignItems: "center", gap: 8 },
});
