import { Check } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, StyleSheet, View } from "react-native";
import {
	useAdminList,
	useUpdateRolePermissions,
	useUpdateUserRoles,
	useUpdateUserStatus,
} from "@/api/queries/admin.queries";
import type { Role, User } from "@/api/types";
import FormField from "@/components/form-field";
import StatusBadge from "@/components/status-badge";
import Button from "@/components/ui/button";
import Input from "@/components/ui/input";
import Text from "@/components/ui/text";
import { isSuperAdmin, Permissions } from "@/features/auth/permissions";
import { useSession } from "@/features/auth/session";
import { useTheme } from "@/hooks/contexts/theme.context";

function CheckRow({
	label,
	hint,
	checked,
	onToggle,
	disabled,
}: {
	label: string;
	hint?: string;
	checked: boolean;
	onToggle: () => void;
	disabled?: boolean;
}) {
	const { colors } = useTheme();
	return (
		<Pressable
			onPress={onToggle}
			disabled={disabled}
			style={[
				styles.check,
				{ borderBottomColor: colors.border },
				disabled && { opacity: 0.5 },
			]}
			accessibilityRole="checkbox"
			accessibilityState={{ checked }}
		>
			<View
				style={[
					styles.box,
					{ borderColor: checked ? colors.primary : colors.border },
					checked && { backgroundColor: colors.primary },
				]}
			>
				{checked ? <Check size={14} color="#fff" /> : null}
			</View>
			<View style={{ flex: 1 }}>
				<Text style={{ fontWeight: "700" }}>{label}</Text>
				{hint ? <Text variant="caption">{hint}</Text> : null}
			</View>
		</Pressable>
	);
}

/** Account status (with an audited reason) and roles (Super Admin only). */
export function UserEditor({ user }: { user: User }) {
	const { t } = useTranslation();
	const { user: me } = useSession();
	const roles = useAdminList<Role>("roles", { page: 1, pageSize: 100 });
	const setStatus = useUpdateUserStatus();
	const setRoles = useUpdateUserRoles();
	const [reason, setReason] = useState("");
	const initialRoleIds = (roles.data?.items ?? [])
		.filter((r) => user.roles.includes(r.name))
		.map((r) => r.id);
	const [picked, setPicked] = useState<string[] | null>(null);
	const roleIds = picked ?? initialRoleIds;
	const canEditRoles =
		isSuperAdmin(me) || me?.permissions.includes(Permissions.UsersRolesManage);
	const disabling = user.status === "Active";

	return (
		<>
			<View style={{ gap: 4 }}>
				<Text variant="muted">{user.email}</Text>
				<View style={{ flexDirection: "row", gap: 6 }}>
					<StatusBadge status={user.status} />
					{user.emailVerified ? null : <StatusBadge status="Pending" />}
				</View>
			</View>

			<FormField label={t("admin.statusReason")}>
				<Input
					value={reason}
					onChangeText={setReason}
					placeholder={t("admin.statusReasonPlaceholder")}
				/>
			</FormField>
			<Button
				variant={disabling ? "destructive" : "default"}
				label={disabling ? t("admin.disableUser") : t("admin.enableUser")}
				loading={setStatus.isPending}
				disabled={disabling && !reason.trim()}
				onPress={() =>
					setStatus.mutate({
						id: user.id,
						body: {
							status: disabling ? "Disabled" : "Active",
							reason: reason.trim() || undefined,
						},
					})
				}
			/>

			<Text style={styles.section}>{t("admin.roles")}</Text>
			<Text variant="caption">{t("admin.rolesHint")}</Text>
			{(roles.data?.items ?? []).map((r) => (
				<CheckRow
					key={r.id}
					label={t(`roles.${r.name}`, { defaultValue: r.name })}
					hint={r.description ?? undefined}
					checked={roleIds.includes(r.id)}
					disabled={!canEditRoles}
					onToggle={() =>
						setPicked(
							roleIds.includes(r.id)
								? roleIds.filter((x) => x !== r.id)
								: [...roleIds, r.id],
						)
					}
				/>
			))}
			<Button
				variant="outline"
				label={t("admin.saveRoles")}
				disabled={!picked || !canEditRoles}
				loading={setRoles.isPending}
				onPress={() => setRoles.mutate({ id: user.id, roleIds })}
			/>
		</>
	);
}

/** The permission codes of a role (Super Admin only). */
export function RoleEditor({ role }: { role: Role }) {
	const { t } = useTranslation();
	const update = useUpdateRolePermissions();
	const known = Object.values(Permissions) as string[];
	const all = [...new Set([...known, ...role.permissions])];
	const [codes, setCodes] = useState<string[]>(role.permissions);
	const changed =
		codes.length !== role.permissions.length ||
		codes.some((c) => !role.permissions.includes(c));

	return (
		<>
			{role.description ? (
				<Text variant="muted">{role.description}</Text>
			) : null}
			<Text style={styles.section}>{t("admin.permissions")}</Text>
			{all.map((code) => (
				<CheckRow
					key={code}
					label={code}
					checked={codes.includes(code)}
					onToggle={() =>
						setCodes(
							codes.includes(code)
								? codes.filter((c) => c !== code)
								: [...codes, code],
						)
					}
				/>
			))}
			<Text variant="caption">{t("admin.superAdminOnly")}</Text>
			<Button
				label={t("common.save")}
				disabled={!changed}
				loading={update.isPending}
				onPress={() => update.mutate({ id: role.id, codes })}
			/>
		</>
	);
}

const styles = StyleSheet.create({
	section: { fontSize: 16, fontWeight: "800", marginTop: 8 },
	check: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		paddingVertical: 10,
		borderBottomWidth: StyleSheet.hairlineWidth,
	},
	box: {
		width: 22,
		height: 22,
		borderRadius: 6,
		borderWidth: 2,
		alignItems: "center",
		justifyContent: "center",
	},
});
