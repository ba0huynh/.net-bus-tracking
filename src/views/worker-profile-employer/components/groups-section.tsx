import { router } from "expo-router";
import { BadgeCheck, Plus, UsersRound } from "lucide-react-native";
import { useEffect, useState } from "react";
import {
	ActivityIndicator,
	ScrollView,
	StyleSheet,
	TouchableOpacity,
} from "react-native";
import Toast from "react-native-toast-message";
import BottomSheet from "@/components/bottom-sheet";
import Section from "@/components/section";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkBox";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useAuth } from "@/features/auth/hooks/auth.context";
import type { WorkerProfileEmployerType } from "@/features/job/types/worker-profile-employer.type";
import WorkerGroupApi from "@/features/worker-group/worker-group.api";
import { refreshWorkerGroupUsers } from "@/features/worker-group/worker-group.keys";
import { useTheme } from "@/hooks/contexts/theme.context";
import useTranslate from "@/hooks/translate.hook";

type Group = WorkerProfileEmployerType["groups"][number];

/**
 * Which of the employer's groups this worker is in, and a sheet to change it.
 *
 * The list is the groups that count on this job — the owner's personal ones
 * for a personal job, the organization's for an organization's — so a group
 * added here is one whose auto-approval actually applies to this job.
 *
 * Ticking a box saves at once, one request per group, rather than waiting for
 * a "done": the checkbox is the record of what is saved. A refused request
 * puts the box back and says so.
 */
export default function GroupsSection({
	groups,
	workerId,
	workerName,
	onChanged,
}: {
	groups: Group[];
	workerId: string;
	workerName: string;
	/** Re-reads the profile once the sheet closes, if anything changed. */
	onChanged: () => void;
}) {
	const { t } = useTranslate("view:workerProfile.groupsManage.");
	const { colors } = useTheme();
	const { auth } = useAuth().state;
	const [open, setOpen] = useState(false);
	// Kept here while the sheet is open, so a tick shows at once and the
	// profile is only re-read when the sheet closes.
	const [memberIds, setMemberIds] = useState(
		() => new Set(groups.filter((g) => g.isMember).map((g) => g.id)),
	);
	const [pendingId, setPendingId] = useState<string | null>(null);
	const [changed, setChanged] = useState(false);

	// A re-read profile is the truth again.
	useEffect(() => {
		setMemberIds(new Set(groups.filter((g) => g.isMember).map((g) => g.id)));
	}, [groups]);

	const memberGroups = groups.filter((g) => memberIds.has(g.id));

	async function toggle(group: Group) {
		const token = auth?.session.token;
		if (!token || pendingId) return;
		const adding = !memberIds.has(group.id);
		const apply = (add: boolean) =>
			setMemberIds((prev) => {
				const next = new Set(prev);
				if (add) next.add(group.id);
				else next.delete(group.id);
				return next;
			});

		apply(adding);
		setPendingId(group.id);
		try {
			const change = { groupId: group.id, userId: workerId, token };
			const ok = adding
				? await WorkerGroupApi.addUser(change)
				: await WorkerGroupApi.removeUser(change);
			if (!ok) throw new Error("refused");
			// The group's own screen lists its members: read again there.
			refreshWorkerGroupUsers(group.id);
			setChanged(true);
		} catch {
			apply(!adding);
			Toast.show({ type: "error", text1: t("saveFailed") });
		} finally {
			setPendingId(null);
		}
	}

	function close() {
		setOpen(false);
		if (changed) {
			setChanged(false);
			onChanged();
		}
	}

	return (
		<Section title={t("title")} Icon={UsersRound}>
			<View
				surface="surface"
				style={[styles.card, { borderColor: colors.border }]}
			>
				{memberGroups.length > 0 ? (
					<View surface="transparent" style={styles.chips}>
						{memberGroups.map((group) => (
							<View
								key={group.id}
								surface="transparent"
								style={[styles.chip, { backgroundColor: colors.primarySubtle }]}
							>
								<Text style={[styles.chipText, { color: colors.primary }]}>
									{group.name}
								</Text>
								{group.isAutoVerified && (
									<BadgeCheck size={14} color={colors.primary} />
								)}
							</View>
						))}
					</View>
				) : (
					<Text variant="muted" style={styles.note}>
						{t("notInAny")}
					</Text>
				)}

				<Button
					variant="outline"
					size="sm"
					label={t("manage")}
					icon={<UsersRound size={16} color={colors.text} />}
					onPress={() => setOpen(true)}
				/>
			</View>

			<BottomSheet visible={open} onDismiss={close}>
				<View surface="transparent" style={styles.sheet}>
					<Text variant="subheading" style={styles.sheetTitle}>
						{t("sheetTitle", { name: workerName })}
					</Text>
					<Text variant="muted" style={styles.note}>
						{t("sheetHint")}
					</Text>

					{groups.length === 0 ? (
						<View surface="transparent" style={styles.empty}>
							<Text variant="muted" style={styles.note}>
								{t("noGroups")}
							</Text>
							<Button
								size="sm"
								label={t("createGroup")}
								icon={<Plus size={16} color={colors.background} />}
								onPress={() => {
									close();
									router.push("/employer/groups/new");
								}}
							/>
						</View>
					) : (
						<ScrollView style={styles.list}>
							{groups.map((group) => {
								const checked = memberIds.has(group.id);
								const busy = pendingId === group.id;
								return (
									<TouchableOpacity
										key={group.id}
										activeOpacity={0.7}
										disabled={!!pendingId}
										onPress={() => toggle(group)}
										accessibilityRole="checkbox"
										accessibilityState={{ checked, busy }}
										style={[styles.row, { borderBottomColor: colors.border }]}
									>
										<View surface="transparent" style={styles.rowText}>
											<Text
												style={[styles.rowName, checked && styles.rowNameOn]}
											>
												{group.name}
											</Text>
											{group.isAutoVerified && (
												<Text style={[styles.auto, { color: colors.primary }]}>
													{t("autoVerified")}
												</Text>
											)}
										</View>
										{busy ? (
											<ActivityIndicator size="small" color={colors.primary} />
										) : (
											<Checkbox
												checked={checked}
												disabled={!!pendingId}
												onCheckedChange={() => toggle(group)}
											/>
										)}
									</TouchableOpacity>
								);
							})}
						</ScrollView>
					)}

					{/* A new group can be made from here at any time, not only with none */}
					<View surface="transparent" style={styles.footer}>
						{groups.length > 0 && (
							<Button
								variant="outline"
								label={t("createGroup")}
								icon={<Plus size={16} color={colors.text} />}
								onPress={() => {
									close();
									router.push("/employer/groups/new");
								}}
								style={styles.footerBtn}
							/>
						)}
						<Button
							label={t("done")}
							onPress={close}
							style={styles.footerBtn}
						/>
					</View>
				</View>
			</BottomSheet>
		</Section>
	);
}

const styles = StyleSheet.create({
	card: { borderWidth: 1, borderRadius: 12, padding: 12, gap: 12 },
	chips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
	chip: {
		flexDirection: "row",
		alignItems: "center",
		gap: 5,
		paddingHorizontal: 10,
		paddingVertical: 5,
		borderRadius: 999,
	},
	chipText: { fontSize: 13, fontWeight: "600" },
	note: { fontSize: 13, lineHeight: 18 },
	sheet: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 20, gap: 14 },
	sheetTitle: { fontSize: 18 },
	footer: { flexDirection: "row", gap: 10, marginTop: 4 },
	footerBtn: { flex: 1 },
	list: { maxHeight: 360 },
	row: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		paddingVertical: 14,
		paddingHorizontal: 4,
		borderBottomWidth: StyleSheet.hairlineWidth,
	},
	rowText: { flex: 1, gap: 2 },
	rowName: { fontSize: 15 },
	rowNameOn: { fontWeight: "600" },
	auto: { fontSize: 12, fontWeight: "600" },
	empty: { alignItems: "center", gap: 12, paddingVertical: 16 },
});
