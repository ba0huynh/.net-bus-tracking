import { type Href, router } from "expo-router";
import { ChartColumn } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { StyleSheet, View } from "react-native";
import Screen from "@/components/layout/screen";
import Card from "@/components/ui/card";
import Text from "@/components/ui/text";
import { hasPermission, Permissions } from "@/features/auth/permissions";
import { useSession } from "@/features/auth/session";
import { MANAGE_GROUPS, RESOURCES } from "@/features/admin/resources";
import { useTheme } from "@/hooks/contexts/theme.context";
import useResponsive from "@/hooks/responsive.hook";

/** Everything an admin can manage, grouped like the API modules. */
export default function ManageView() {
	const { t } = useTranslation();
	const { colors } = useTheme();
	const { user } = useSession();
	const { isWide } = useResponsive();
	const allowed = (permissions: string[]) =>
		permissions.some((p) => hasPermission(user, p));

	const tile = (
		key: string,
		title: string,
		hint: string,
		Icon: typeof ChartColumn,
		href: Href,
		enabled: boolean,
	) => (
		<Card
			key={key}
			onPress={enabled ? () => router.push(href) : undefined}
			style={[
				styles.tile,
				isWide && styles.tileWide,
				!enabled && { opacity: 0.45 },
			]}
		>
			<View style={[styles.icon, { backgroundColor: colors.primarySubtle }]}>
				<Icon size={20} color={colors.primary} />
			</View>
			<Text style={styles.tileTitle}>{title}</Text>
			<Text variant="caption" numberOfLines={2}>
				{enabled ? hint : t("admin.noPermission")}
			</Text>
		</Card>
	);

	return (
		<Screen title={t("nav.manage")}>
			{MANAGE_GROUPS.map((group) => (
				<View key={group.title} style={{ gap: 10 }}>
					<Text style={styles.group}>{t(group.title)}</Text>
					<View style={styles.grid}>
						{group.resources.map((r) => {
							const c = RESOURCES[r];
							return tile(
								r,
								t(c.title),
								t(c.description),
								c.Icon,
								`/admin/manage/${r}` as Href,
								allowed(c.permissions),
							);
						})}
					</View>
				</View>
			))}
			<View style={{ gap: 10 }}>
				<Text style={styles.group}>{t("admin.groups.reports")}</Text>
				<View style={styles.grid}>
					{tile(
						"reports",
						t("admin.reports.title"),
						t("admin.reports.hint"),
						ChartColumn,
						"/admin/reports",
						allowed([Permissions.OperationsReadAll]),
					)}
				</View>
			</View>
		</Screen>
	);
}

const styles = StyleSheet.create({
	group: {
		fontSize: 13,
		fontWeight: "800",
		textTransform: "uppercase",
		letterSpacing: 0.6,
		opacity: 0.7,
	},
	grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
	tile: { width: "48%", flexGrow: 1, gap: 6 },
	tileWide: { width: "31%", flexGrow: 0 },
	icon: {
		width: 36,
		height: 36,
		borderRadius: 10,
		alignItems: "center",
		justifyContent: "center",
	},
	tileTitle: { fontSize: 15, fontWeight: "800" },
});
