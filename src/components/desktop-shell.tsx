import { usePathname } from "expo-router";
import type { ReactNode } from "react";
import { View } from "react-native";
import DesktopSidebar from "@/components/navigation/desktop-sidebar";
import { useTheme } from "@/hooks/contexts/theme.context";
import useResponsive from "@/hooks/responsive.hook";

/** Routes drawn edge to edge on desktop, without the sidebar. */
const FULL_SCREEN_ROUTES = [/^\/signin\b/, /^\/auth\//];

/**
 * The desktop web frame: the sidebar on the left, the app beside it. Lives
 * once around the root stack so every screen has it. `children` keeps the
 * same place in the tree whether the sidebar is drawn or not, so crossing the
 * desktop width does not remount the navigator.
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
