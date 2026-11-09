import {
	Bell,
	BusFront,
	ClipboardList,
	History,
	LayoutDashboard,
	ListChecks,
	type LucideIcon,
	Map as MapIcon,
	Route,
	Settings2,
	Star,
	TriangleAlert,
	UserRound,
} from "lucide-react-native";
import type { AccountMode } from "./account-mode.store";

export type NavItem = {
	/** File name under the mode's (tabs) folder. */
	name: string;
	href: string;
	/** i18n key */
	label: string;
	Icon: LucideIcon;
};

/**
 * The tabs of each side. The mobile tab bar and the desktop sidebar both read
 * this, so adding a screen to a side is one entry here plus its route file.
 */
export const NAVIGATION: Record<AccountMode, NavItem[]> = {
	passenger: [
		{ name: "index", href: "/", label: "nav.map", Icon: MapIcon },
		{ name: "routes", href: "/routes", label: "nav.routes", Icon: Route },
		{ name: "alerts", href: "/alerts", label: "nav.alerts", Icon: Bell },
		{ name: "saved", href: "/saved", label: "nav.saved", Icon: Star },
		{
			name: "account",
			href: "/account",
			label: "nav.account",
			Icon: UserRound,
		},
	],
	driver: [
		{
			name: "index",
			href: "/driver",
			label: "nav.currentTrip",
			Icon: BusFront,
		},
		{
			name: "assignments",
			href: "/driver/assignments",
			label: "nav.assignments",
			Icon: ClipboardList,
		},
		{
			name: "history",
			href: "/driver/history",
			label: "nav.history",
			Icon: History,
		},
		{
			name: "incidents",
			href: "/driver/incidents",
			label: "nav.incidents",
			Icon: TriangleAlert,
		},
		{
			name: "account",
			href: "/driver/account",
			label: "nav.account",
			Icon: UserRound,
		},
	],
	admin: [
		{
			name: "index",
			href: "/admin",
			label: "nav.dashboard",
			Icon: LayoutDashboard,
		},
		{
			name: "trips",
			href: "/admin/trips",
			label: "nav.trips",
			Icon: ListChecks,
		},
		{
			name: "manage",
			href: "/admin/manage",
			label: "nav.manage",
			Icon: Settings2,
		},
		{
			name: "account",
			href: "/admin/account",
			label: "nav.account",
			Icon: UserRound,
		},
	],
};

/** Whether `pathname` is inside a nav item (the root tab only matches itself). */
export function isActive(item: NavItem, pathname: string) {
	if (item.href === "/" || item.href === "/driver" || item.href === "/admin") {
		return pathname === item.href || pathname === `${item.href}/`;
	}
	return pathname === item.href || pathname.startsWith(`${item.href}/`);
}
