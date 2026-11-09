import { usePathname } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { Platform, StyleSheet, TouchableOpacity, View } from "react-native";
import { shadow } from "@/common/styles/shadow";
import { Text } from "@/components/ui/font-text";
import { useTheme } from "@/hooks/contexts/theme.context";
import { goBackOrHome } from "@/hooks/useDefaultScreenOptions";

/**
 * A back bar for screens that draw their own top instead of using the stack
 * header. Shown on every platform — it used to be iOS only, which left Android
 * and the web with no way back on screen.
 */
export default function Header({
	backLabel,
	onBack,
	paddingTop,
}: {
	backLabel?: string;
	onBack?: () => void;
	paddingTop?: number;
}) {
	const { colors } = useTheme();
	const { t } = useTranslation();
	const pathname = usePathname();

	return (
		// A background of its own: Android draws the elevation shadow badly on a
		// transparent view.
		<View
			style={[
				styles.container,
				{ marginTop: paddingTop, backgroundColor: colors.background },
			]}
		>
			<View style={[styles.hairline, { backgroundColor: colors.border }]} />

			<TouchableOpacity
				style={styles.leftSlot}
				onPress={onBack ?? (() => goBackOrHome(pathname))}
				activeOpacity={0.5}
				hitSlop={{ top: 10, bottom: 10, left: 8, right: 8 }}
				accessibilityRole="button"
				accessibilityLabel={backLabel || t("common.back")}
			>
				<ChevronLeft color={colors.primary} />
				<Text
					style={[styles.backLabel, { color: colors.primary }]}
					numberOfLines={1}
				>
					{backLabel || t("common.back")}
				</Text>
			</TouchableOpacity>
		</View>
	);
}

/** iOS's compact bar height; Android's and the web's standard one elsewhere. */
const HEADER_HEIGHT = Platform.OS === "ios" ? 40 : 52;

const styles = StyleSheet.create({
	container: {
		width: "100%",
		height: HEADER_HEIGHT,
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		paddingHorizontal: 8,
		...shadow({
			color: "#000",
			offsetX: 0,
			offsetY: 0.5,
			opacity: 0.12,
			blur: 0,
			elevation: 4,
		}),
	},
	hairline: {
		position: "absolute",
		bottom: 0,
		left: 0,
		right: 0,
		height: StyleSheet.hairlineWidth,
	},
	leftSlot: {
		position: "absolute",
		left: 8,
		flexDirection: "row",
		alignItems: "center",
		gap: 3,
		maxWidth: "35%",
	},
	backLabel: {
		fontSize: 17,
		fontWeight: "400",
		letterSpacing: -0.2,
	},
});
