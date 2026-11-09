import { router } from "expo-router";
import { BusFront, UserRound } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";
import Toast from "react-native-toast-message";
import Text from "@/components/ui/text";
import {
	ACCOUNT_MODES,
	type AccountMode,
} from "@/features/account-mode/account-mode.store";
import useAccountMode from "@/features/account-mode/use-account-mode";
import { useSession } from "@/features/auth/session";
import { useTheme } from "@/hooks/contexts/theme.context";

const ICONS = { passenger: UserRound, driver: BusFront };

/**
 * The account-type toggle: Passenger / Driver. Sides the user has no
 * role for are shown greyed out with a hint, so it is clear they exist.
 */
export default function ModeSwitcher({ compact }: { compact?: boolean }) {
	const { t } = useTranslation();
	const { colors } = useTheme();
	const { mode, available, switchTo } = useAccountMode();
	const { user } = useSession();

	// A side the user cannot open is still tappable: guests are sent to sign in,
	// signed-in users without the role are told why. A dead tab explains nothing.
	const pick = (m: AccountMode) => {
		if (available.includes(m)) return switchTo(m);
		if (!user) return router.push("/signin");
		Toast.show({ type: "info", text1: t(`auth.${m}NoAccess`) });
	};

	return (
		<View style={{ gap: 6 }}>
			<View style={[styles.track, { backgroundColor: "#EEF2F6" }]}>
				{ACCOUNT_MODES.map((m: AccountMode) => {
					const Icon = ICONS[m];
					const active = m === mode;
					const enabled = available.includes(m);
					return (
						<Pressable
							key={m}
							onPress={() => pick(m)}
							accessibilityRole="tab"
							accessibilityState={{ selected: active }}
							style={[
								styles.item,
								compact && styles.itemCompact,
								active && { backgroundColor: colors.primary },
								!enabled && { opacity: 0.4 },
							]}
						>
							<Icon
								size={compact ? 16 : 18}
								color={active ? "#fff" : colors.textMuted}
							/>
							<Text
								numberOfLines={1}
								style={[
									styles.label,
									compact && styles.labelCompact,
									{ color: active ? "#fff" : colors.textMuted },
								]}
							>
								{t(`mode.${m}`)}
							</Text>
						</Pressable>
					);
				})}
			</View>
			{available.length < ACCOUNT_MODES.length ? (
				<Text variant="caption">{t("mode.lockedHint")}</Text>
			) : null}
		</View>
	);
}

const styles = StyleSheet.create({
	track: { flexDirection: "row", borderRadius: 14, padding: 4, gap: 4 },
	item: {
		flex: 1,
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 6,
		paddingVertical: 10,
		borderRadius: 10,
	},
	itemCompact: { paddingVertical: 8, gap: 4 },
	label: { fontSize: 14, fontWeight: "700" },
	labelCompact: { fontSize: 12 },
});
