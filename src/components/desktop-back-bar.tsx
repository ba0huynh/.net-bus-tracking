import { usePathname } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet } from "react-native";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useTheme } from "@/hooks/contexts/theme.context";
import useResponsive from "@/hooks/responsive.hook";
import { goBackOrHome } from "@/hooks/useDefaultScreenOptions";

/**
 * The in-page back bar for desktop web. `useDefaultScreenOptions` hides the
 * stack header there (`headerShown: !isDesktop`), so a screen that does not
 * draw its own top has no way back on screen. Renders nothing on phones, where
 * the stack header (or the screen's own top) already has one.
 *
 * Put it first inside the screen, above the content. `maxWidth` should match
 * the width the screen centres its content at, so the arrow lines up with it.
 */
export default function DesktopBackBar({
	title,
	onBack,
	right,
	maxWidth = 760,
}: {
	title?: string;
	/** Defaults to `goBackOrHome`: back, or home when there is no history. */
	onBack?: () => void;
	/** Actions on the right, e.g. a refresh or add button. */
	right?: ReactNode;
	maxWidth?: number;
}) {
	const { colors } = useTheme();
	const { t } = useTranslation();
	const { isDesktop } = useResponsive();
	const pathname = usePathname();

	if (!isDesktop) return null;

	return (
		<View surface="transparent" style={styles.container}>
			<View surface="transparent" style={[styles.inner, { maxWidth }]}>
				<Pressable
					onPress={onBack ?? (() => goBackOrHome(pathname))}
					accessibilityRole="button"
					accessibilityLabel={t("common.back")}
					style={styles.backBtn}
				>
					<ChevronLeft size={24} color={colors.primary} />
				</Pressable>
				{title ? (
					<Text variant="subheading" style={styles.title} numberOfLines={1}>
						{title}
					</Text>
				) : (
					<View surface="transparent" style={styles.title} />
				)}
				{right}
			</View>
		</View>
	);
}

const styles = StyleSheet.create({
	container: { width: "100%", paddingTop: 16, paddingHorizontal: 16 },
	inner: {
		width: "100%",
		alignSelf: "center",
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
	},
	backBtn: {
		width: 40,
		height: 40,
		borderRadius: 20,
		alignItems: "center",
		justifyContent: "center",
	},
	title: { flex: 1 },
});
