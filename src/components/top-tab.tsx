import type { ReactNode } from "react";
import { ScrollView, StyleSheet, TouchableOpacity } from "react-native";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useTheme } from "@/hooks/contexts/theme.context";

export interface TabConfig {
	value: string;
	title: string;
	/**
	 * A red dot beside the label, for "there is something here" without
	 * committing to a number — the same signal the bottom tab bar uses.
	 */
	showBadge?: boolean;
}

interface TopTabProps {
	config: TabConfig[];
	activeValue: string;
	onTabChange: (value: string) => void;
	children: ReactNode;
	/**
	 * Optional action pinned to the end of the tab bar — outside the scroller, so
	 * it stays reachable however many tabs there are. For a destination that sits
	 * alongside the tabs rather than being one of them.
	 */
	right?: ReactNode;
	/**
	 * Optional action after the last tab, inside the scroller — it moves with
	 * the tabs instead of holding a fixed spot at the edge.
	 */
	trailing?: ReactNode;
}
export const TopTab = ({
	config,
	activeValue,
	onTabChange,
	children,
	right,
	trailing,
}: TopTabProps) => {
	const { colors } = useTheme();
	const styles = makeStyles(colors);

	return (
		<View surface="background" style={styles.container}>
			<View surface="background" style={styles.tabBarWrapper}>
				<ScrollView
					horizontal
					showsHorizontalScrollIndicator={false}
					style={styles.tabsScroller}
					contentContainerStyle={styles.tabsContent}
				>
					{config.map((tab) => {
						const isActive = activeValue === tab.value;
						return (
							<TouchableOpacity
								key={tab.value}
								onPress={() => onTabChange(tab.value)}
								style={[
									styles.tab,
									isActive && [
										styles.tabActive,
										{ borderBottomColor: colors.primary },
									],
								]}
							>
								<View surface="transparent" style={styles.tabLabelRow}>
									<Text
										style={[
											styles.tabLabel,
											isActive && { color: colors.primary },
										]}
									>
										{tab.title}
									</Text>
									{tab.showBadge && (
										<View
											surface="transparent"
											style={[styles.badge, { backgroundColor: colors.danger }]}
										/>
									)}
								</View>
							</TouchableOpacity>
						);
					})}
					{!!trailing && (
						<View surface="transparent" style={styles.trailing}>
							{trailing}
						</View>
					)}
				</ScrollView>
				{!!right && (
					<View surface="transparent" style={styles.right}>
						{right}
					</View>
				)}
			</View>

			<View surface="background" style={styles.contentWrapper}>
				{children}
			</View>
		</View>
	);
};

const makeStyles = (colors: ReturnType<typeof useTheme>["colors"]) =>
	StyleSheet.create({
		container: { flex: 1, flexDirection: "column" },
		tabBarWrapper: {
			height: 48, // fixed height, no longer ambiguous
			borderBottomWidth: 1,
			borderBottomColor: colors.border,
			// Row, so the trailing action sits beside the tabs. Without this the
			// wrapper stacks them and the 48px height clips the tabs out of sight.
			flexDirection: "row",
			// stretch, not center: the scroller keeps the full 48px so the active
			// tab's underline stays where it was.
			alignItems: "stretch",
		},
		// flex so the tabs take the space the action does not, rather than the
		// scroller collapsing to nothing inside a row.
		tabsScroller: { flex: 1 },
		right: {
			justifyContent: "center",
			paddingLeft: 8,
			paddingRight: 16,
			flexShrink: 0,
		},
		trailing: { justifyContent: "center", marginLeft: 8 },
		tabsContent: {
			paddingHorizontal: 16,
			gap: 4,
			alignItems: "center",
		},
		tab: {
			paddingHorizontal: 16,
			paddingTop: 12,
			paddingBottom: 10,
			borderBottomWidth: 2,
			borderBottomColor: "transparent",
		},
		tabActive: {},
		tabLabelRow: { flexDirection: "row", alignItems: "center", gap: 6 },
		tabLabel: {
			fontSize: 14,
			fontWeight: "600",
			color: colors.textMuted,
		},
		badge: { width: 8, height: 8, borderRadius: 4 },
		contentWrapper: {
			flex: 1, // guarantees children get all remaining space
		},
	});
