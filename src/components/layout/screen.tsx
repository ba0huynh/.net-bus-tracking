import { type Href, router } from "expo-router";
import { ChevronLeft } from "lucide-react-native";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import {
	Pressable,
	RefreshControl,
	ScrollView,
	type StyleProp,
	StyleSheet,
	View,
	type ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Text from "@/components/ui/text";
import useAccountMode from "@/features/account-mode/use-account-mode";
import { useTheme } from "@/hooks/contexts/theme.context";
import useResponsive from "@/hooks/responsive.hook";

/** Back, or to the home of the current side when there is no history. */
export function useGoBack() {
	const { home } = useAccountMode();
	return (fallback?: Href) => {
		if (router.canGoBack()) router.back();
		else router.replace(fallback ?? home);
	};
}

export function ScreenHeader({
	title,
	subtitle,
	back,
	right,
}: {
	title: ReactNode;
	subtitle?: ReactNode;
	back?: boolean | Href;
	right?: ReactNode;
}) {
	const { colors } = useTheme();
	const { t } = useTranslation();
	const goBack = useGoBack();
	return (
		<View style={styles.header}>
			{back ? (
				<Pressable
					onPress={() => goBack(typeof back === "boolean" ? undefined : back)}
					hitSlop={12}
					accessibilityRole="button"
					accessibilityLabel={t("common.back")}
					style={styles.back}
				>
					<ChevronLeft size={26} color={colors.primary} />
				</Pressable>
			) : null}
			<View style={styles.titleBox}>
				{typeof title === "string" ? (
					<Text style={styles.title} numberOfLines={1}>
						{title}
					</Text>
				) : (
					title
				)}
				{typeof subtitle === "string" ? (
					<Text variant="muted" style={styles.subtitle} numberOfLines={1}>
						{subtitle}
					</Text>
				) : (
					subtitle
				)}
			</View>
			{right ? <View style={styles.right}>{right}</View> : null}
		</View>
	);
}

/**
 * The frame of every screen: safe-area top, a header, and a scrolling body
 * capped to a readable width on desktop. `scroll={false}` for screens that
 * lay out their own scrolling (maps, lists).
 */
export default function Screen({
	title,
	subtitle,
	back,
	right,
	children,
	scroll = true,
	refreshing,
	onRefresh,
	contentStyle,
	wide,
}: {
	title?: ReactNode;
	subtitle?: ReactNode;
	back?: boolean | Href;
	right?: ReactNode;
	children: ReactNode;
	scroll?: boolean;
	refreshing?: boolean;
	onRefresh?: () => void;
	contentStyle?: StyleProp<ViewStyle>;
	/** Desktop: use the full width instead of a centred column. */
	wide?: boolean;
}) {
	const insets = useSafeAreaInsets();
	const { colors } = useTheme();
	const { isDesktop } = useResponsive();
	const column = [
		styles.column,
		!wide && isDesktop && styles.columnDesktop,
	] as StyleProp<ViewStyle>;

	return (
		<View
			style={[
				styles.root,
				{ backgroundColor: colors.background, paddingTop: insets.top },
			]}
		>
			{title !== undefined ? (
				<View style={column}>
					<ScreenHeader
						title={title}
						subtitle={subtitle}
						back={back}
						right={right}
					/>
				</View>
			) : null}
			{scroll ? (
				<ScrollView
					style={styles.flex}
					contentContainerStyle={[
						column,
						styles.content,
						{ paddingBottom: insets.bottom + 24 },
						contentStyle,
					]}
					keyboardShouldPersistTaps="handled"
					refreshControl={
						onRefresh ? (
							<RefreshControl
								refreshing={!!refreshing}
								onRefresh={onRefresh}
								tintColor={colors.primary}
							/>
						) : undefined
					}
				>
					{children}
				</ScrollView>
			) : (
				<View style={[styles.flex, column, contentStyle]}>{children}</View>
			)}
		</View>
	);
}

const styles = StyleSheet.create({
	root: { flex: 1 },
	flex: { flex: 1 },
	column: { width: "100%" },
	columnDesktop: { maxWidth: 980, alignSelf: "center" },
	content: { paddingHorizontal: 16, gap: 14 },
	header: {
		flexDirection: "row",
		alignItems: "center",
		paddingHorizontal: 16,
		paddingTop: 10,
		paddingBottom: 10,
		gap: 8,
		minHeight: 56,
	},
	back: { marginLeft: -8 },
	titleBox: { flex: 1, gap: 2 },
	title: { fontSize: 22, fontWeight: "800" },
	subtitle: { fontSize: 13 },
	right: { flexDirection: "row", alignItems: "center", gap: 8 },
});
