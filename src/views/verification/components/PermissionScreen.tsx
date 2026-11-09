import { Feather } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { StyleSheet, TouchableOpacity } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useTheme } from "@/hooks/contexts/theme.context";

/**
 * Stands in for the camera when permission has not been granted.
 *
 * It used to be a bespoke dark-navy panel with an indigo accent — the only
 * screen in the app wearing either — which read as a different product in
 * light mode. It is a normal themed screen now; the camera behind it is what
 * should be dark, not the explanation of why it is not running.
 */
const PermissionScreen = ({
	onRequest,
	onBack,
}: {
	onRequest: () => void;
	onBack: () => void;
}) => {
	const { colors, isDark } = useTheme();
	const { t } = useTranslation();
	const insets = useSafeAreaInsets();

	return (
		<View
			surface="background"
			style={[
				permStyles.container,
				{ paddingTop: insets.top + 16, paddingBottom: insets.bottom + 24 },
			]}
		>
			<TouchableOpacity
				onPress={onBack}
				style={[permStyles.backBtn, { backgroundColor: colors.surface }]}
			>
				<Feather name="arrow-left" size={20} color={colors.textMuted} />
			</TouchableOpacity>

			<View
				surface="transparent"
				style={[
					permStyles.iconWrap,
					{
						backgroundColor: isDark
							? colors.primary + "20"
							: colors.primarySubtle,
					},
				]}
			>
				<Feather name="camera" size={40} color={colors.primary} />
			</View>

			<Text variant="subheading" style={permStyles.title}>
				{t("verification.permission.title")}
			</Text>
			<Text variant="muted" style={permStyles.body}>
				{t("verification.permission.body")}
			</Text>

			<View surface="transparent" style={permStyles.bullets}>
				{["dataUse", "notStored", "encrypted"].map((key) => (
					<View key={key} surface="transparent" style={permStyles.bullet}>
						<Feather name="shield" size={14} color={colors.success} />
						<Text style={[permStyles.bulletText, { color: colors.text }]}>
							{t(`verification.permission.assurances.${key}`)}
						</Text>
					</View>
				))}
			</View>

			<TouchableOpacity
				style={[permStyles.btn, { backgroundColor: colors.primary }]}
				onPress={onRequest}
				activeOpacity={0.85}
			>
				<Text style={permStyles.btnText}>
					{t("verification.permission.allowButton")}
				</Text>
			</TouchableOpacity>
		</View>
	);
};

const permStyles = StyleSheet.create({
	container: {
		flex: 1,
		paddingHorizontal: 28,
		alignItems: "center",
		justifyContent: "center",
		gap: 20,
	},
	backBtn: {
		position: "absolute",
		top: 56,
		left: 20,
		width: 36,
		height: 36,
		borderRadius: 10,
		alignItems: "center",
		justifyContent: "center",
	},
	iconWrap: {
		width: 88,
		height: 88,
		borderRadius: 24,
		alignItems: "center",
		justifyContent: "center",
		marginBottom: 4,
	},
	title: { fontSize: 22, fontWeight: "700", textAlign: "center" },
	body: { fontSize: 14, textAlign: "center", lineHeight: 22 },
	bullets: { alignSelf: "stretch", gap: 12, marginTop: 4 },
	bullet: { flexDirection: "row", alignItems: "center", gap: 10 },
	bulletText: { fontSize: 14, fontWeight: "500" },
	btn: {
		marginTop: 8,
		borderRadius: 14,
		height: 52,
		alignSelf: "stretch",
		alignItems: "center",
		justifyContent: "center",
	},
	btnText: { fontSize: 16, fontWeight: "700", color: "#fff" },
});
export default PermissionScreen;
