import { Tabs } from "expo-router";
import type { BottomTabBarProps } from "expo-router/js-tabs";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Text from "@/components/ui/text";
import type { AccountMode } from "@/features/account-mode/account-mode.store";
import { NAVIGATION } from "@/features/account-mode/navigation";
import { useTheme } from "@/hooks/contexts/theme.context";
import useResponsive from "@/hooks/responsive.hook";
import * as Haptics from "expo-haptics";
import { Platform } from "react-native";

/**
 * The tab navigator of one side (passenger / driver / admin), from
 * NAVIGATION. On desktop web there is no tab bar: the sidebar navigates.
 */
export default function AppTabs({ mode }: { mode: AccountMode }) {
	const { t } = useTranslation();
	const items = NAVIGATION[mode];
	return (
		<Tabs
			screenOptions={{ headerShown: false, animation: "fade" }}
			tabBar={(props) => <TabBar {...props} mode={mode} />}
		>
			{items.map((item) => (
				<Tabs.Screen
					key={item.name}
					name={item.name}
					options={{ title: t(item.label) }}
				/>
			))}
		</Tabs>
	);
}

function TabBar({
	state,
	emitter,
	navigateToTab,
	mode,
}: BottomTabBarProps & { mode: AccountMode }) {
	const { t } = useTranslation();
	const { colors } = useTheme();
	const insets = useSafeAreaInsets();
	const { isDesktop } = useResponsive();
	if (isDesktop) return null;

	const items = NAVIGATION[mode];
	return (
		<View
			style={[
				styles.bar,
				{
					backgroundColor: colors.background,
					borderTopColor: colors.border,
					paddingBottom: Math.max(insets.bottom, 8),
				},
			]}
		>
			{state.routes.map((route, index) => {
				const item = items.find((i) => i.name === route.name);
				if (!item) return null;
				const focused = state.index === index;
				const color = focused ? colors.primary : colors.textMuted;
				return (
					<Pressable
						key={route.key}
						accessibilityRole="tab"
						accessibilityState={{ selected: focused }}
						onPressIn={() => {
							if (Platform.OS === "ios") {
								void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
							}
						}}
						onPress={() => {
							const event = emitter.emit({
								type: "tabPress",
								target: route.key,
								canPreventDefault: true,
							});
							if (!focused && !event.defaultPrevented) navigateToTab(route.key);
						}}
						style={styles.tab}
					>
						<View
							style={[
								styles.iconPill,
								focused && { backgroundColor: colors.primarySubtle },
							]}
						>
							<item.Icon size={22} color={color} />
						</View>
						<Text numberOfLines={1} style={[styles.label, { color }]}>
							{t(item.label)}
						</Text>
					</Pressable>
				);
			})}
		</View>
	);
}

const styles = StyleSheet.create({
	bar: {
		flexDirection: "row",
		borderTopWidth: StyleSheet.hairlineWidth,
		paddingTop: 6,
	},
	tab: { flex: 1, alignItems: "center", gap: 2 },
	iconPill: {
		paddingHorizontal: 16,
		paddingVertical: 4,
		borderRadius: 999,
	},
	label: { fontSize: 11, fontWeight: "700" },
});
