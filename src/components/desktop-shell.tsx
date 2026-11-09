import { usePathname } from "expo-router";
import type { ReactNode } from "react";
import { View } from "react-native";
import useResponsive from "@/hooks/responsive.hook";
import DesktopSidebar from "@/components/desktop-sidebar";
import { useTheme } from "@/hooks/contexts/theme.context";

/**
 * Screens drawn edge to edge on desktop: signing in and up, and a call. Every
 * other route gets the sidebar.
 */
const FULL_SCREEN_ROUTES = [/^\/chat\/[^/]+\/call\b/];

/**
 * The desktop web frame: the sidebar on the left, the app beside it.
 *
 * Lives once, around the root stack, so every screen — tabs, details, forms,
 * new ones — has the sidebar without each page wrapping itself. The sidebar
 * reads the active item from the pathname, so it needs nothing from the
 * navigator it sits beside.
 *
 * `children` keeps the same place in the tree whether the sidebar is drawn or
 * not: crossing the desktop width, or opening sign-in, must not remount the
 * navigator and lose its history.
 */
export default function DesktopShell({ children }: { children: ReactNode }) {
	
	const pathname = usePathname() || "";
	const { colors } = useTheme();

	const { isDesktop } = useResponsive();
	const showSidebar =
		isDesktop && !FULL_SCREEN_ROUTES.some((route) => route.test(pathname));

	return (
		<View
			style={{
				flex: 1,
				flexDirection: "row",
				height: "100%",
				width: "100%",
				backgroundColor: colors.background,
			}}
		>
			{showSidebar ? <DesktopSidebar /> : null}
			<View style={{ flex: 1, height: "100%" }}>{children}</View>
		</View>
	);
}
