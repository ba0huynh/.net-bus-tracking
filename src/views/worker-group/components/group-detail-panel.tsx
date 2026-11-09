import { Briefcase } from "lucide-react-native";
import { useState } from "react";
import { ActivityIndicator, StyleSheet, TouchableOpacity } from "react-native";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import {
	useWorkerGroupJobs,
	useWorkerGroupUsers,
} from "@/features/worker-group/worker-group.query";
import { useTheme } from "@/hooks/contexts/theme.context";
import useTranslate from "@/hooks/translate.hook";

type Tab = "users" | "jobs";

function Avatar({ name, size = 36 }: { name: string; size?: number }) {
	const { colors } = useTheme();
	const initials = name
		.split(" ")
		.slice(0, 2)
		.map((w) => w[0]?.toUpperCase() ?? "")
		.join("");

	return (
		<View
			surface="transparent"
			style={[
				styles.avatar,
				{
					width: size,
					height: size,
					borderRadius: size / 2,
					backgroundColor: colors.primary + "33",
				},
			]}
		>
			<Text
				variant="primary"
				style={{ fontSize: size * 0.38, fontWeight: "700" }}
			>
				{initials}
			</Text>
		</View>
	);
}

function Empty({ label }: { label: string }) {
	return (
		<View surface="transparent" style={styles.empty}>
			<Text variant="muted" style={styles.emptyLabel}>
				{label}
			</Text>
		</View>
	);
}

function TabBar({
	active,
	onChange,
}: {
	active: Tab;
	onChange: (tab: Tab) => void;
}) {
	const { t } = useTranslate("screens.groups.");
	const { colors } = useTheme();

	return (
		<View
			surface="transparent"
			style={[styles.tabBar, { borderBottomColor: colors.border }]}
		>
			{(["users", "jobs"] as Tab[]).map((tab) => (
				<TouchableOpacity
					key={tab}
					style={[
						styles.tab,
						active === tab && {
							borderBottomWidth: 2,
							borderBottomColor: colors.primary,
						},
					]}
					onPress={() => onChange(tab)}
					activeOpacity={0.7}
				>
					<Text
						variant={active === tab ? "primary" : "muted"}
						style={[styles.tabLabel, active === tab && styles.tabLabelActive]}
					>
						{t(tab === "users" ? "tabWorkers" : "tabJobs")}
					</Text>
				</TouchableOpacity>
			))}
		</View>
	);
}

export default function GroupDetailPanel({ groupId }: { groupId: string }) {
	const { colors } = useTheme();
	const { t } = useTranslate("screens.groups.");
	const users = useWorkerGroupUsers(groupId);
	const jobs = useWorkerGroupJobs(groupId);
	const [tab, setTab] = useState<Tab>("users");

	const groupUsers = users.data ?? [];
	const groupJobs = jobs.data ?? [];
	const loadingUsers = users.isLoading;
	const loadingJobs = jobs.isLoading;

	const rowStyle = [styles.row, { borderBottomColor: colors.border }];

	return (
		<View
			surface="transparent"
			style={[styles.panel, { borderTopColor: colors.border }]}
		>
			<TabBar active={tab} onChange={setTab} />

			{tab === "users" && (
				<View surface="transparent" style={styles.list}>
					{loadingUsers ? (
						<ActivityIndicator color={colors.primary} style={styles.spinner} />
					) : groupUsers.length === 0 ? (
						<Empty label={t("noWorkers")} />
					) : (
						groupUsers.map((user) => (
							<View surface="transparent" key={user.id} style={rowStyle}>
								<Avatar name={user.name} />
								<View surface="transparent" style={styles.rowText}>
									<Text style={styles.rowTitle}>{user.name}</Text>
									<Text variant="caption" style={styles.rowSubtitle}>
										@{user.username}
									</Text>
								</View>
							</View>
						))
					)}
				</View>
			)}

			{tab === "jobs" && (
				<View surface="transparent" style={styles.list}>
					{loadingJobs ? (
						<ActivityIndicator color={colors.primary} style={styles.spinner} />
					) : groupJobs.length === 0 ? (
						<Empty label={t("noJobs")} />
					) : (
						groupJobs.map((job) => (
							<View surface="transparent" key={job.id} style={rowStyle}>
								<View
									surface="background"
									style={[styles.jobIcon, { borderColor: colors.border }]}
								>
									<Briefcase size={16} color={colors.textMuted} />
								</View>
								<View surface="transparent" style={styles.rowText}>
									<Text style={styles.rowTitle}>
										{job.title ?? t("untitledJob")}
									</Text>
									{!!job.description && (
										<Text
											variant="caption"
											style={styles.rowSubtitle}
											numberOfLines={1}
										>
											{job.description}
										</Text>
									)}
								</View>
							</View>
						))
					)}
				</View>
			)}
		</View>
	);
}

const styles = StyleSheet.create({
	panel: { borderTopWidth: StyleSheet.hairlineWidth },

	tabBar: { flexDirection: "row", borderBottomWidth: StyleSheet.hairlineWidth },
	tab: { flex: 1, paddingVertical: 10, alignItems: "center" },
	tabLabel: { fontSize: 13, fontWeight: "500" },
	tabLabelActive: { fontWeight: "700" },

	list: { paddingHorizontal: 14, paddingTop: 10, paddingBottom: 14 },
	spinner: { marginVertical: 16 },
	empty: { paddingVertical: 20, alignItems: "center" },
	emptyLabel: { fontSize: 13, textAlign: "center" },

	row: {
		flexDirection: "row",
		alignItems: "center",
		gap: 10,
		paddingVertical: 8,
		borderBottomWidth: StyleSheet.hairlineWidth,
	},
	rowText: { flex: 1 },
	rowTitle: { fontSize: 14, fontWeight: "500" },
	rowSubtitle: { fontSize: 12, marginTop: 1 },

	avatar: { alignItems: "center", justifyContent: "center" },
	jobIcon: {
		width: 36,
		height: 36,
		borderRadius: 8,
		alignItems: "center",
		justifyContent: "center",
		borderWidth: StyleSheet.hairlineWidth,
	},
});
