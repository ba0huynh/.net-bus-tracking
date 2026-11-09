import { useLocalSearchParams } from "expo-router";
import { Plus, Trash2, Users } from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FlatList, StyleSheet, TouchableOpacity } from "react-native";
import type { User } from "@/common/interfaces/User";
import MascotLoading from "@/components/mascot/mascot-loading";
import { ConfirmModal } from "@/components/modals/Confirm";
import UserSearchModal from "@/components/modals/UserSearch";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { OrganizationUserStatusEnum } from "@/constants/DatabaseEnum";
import { useAuth } from "@/features/auth/hooks/auth.context";
import OrganizationApi from "@/features/organization/organization.api";
import { updateOrganizationMembers } from "@/features/organization/organization.keys";
import {
	useOrganizationMembers,
	useOrganizations,
} from "@/features/organization/organization.query";
import { useTheme } from "@/hooks/contexts/theme.context";

type Tab = "joined" | "pending";

const OrganizationMembersView = () => {
	const { t } = useTranslation();
	const { colors, isDark } = useTheme();

	const { organizationId } = useLocalSearchParams<{ organizationId: string }>();
	const {
		state: { isLoading: isPendingAuth },
		token,
	} = useAuth();
	const members = useOrganizationMembers(organizationId);
	const users = members.data ?? [];
	const isLoading = members.data === undefined && !members.isError;

	const [userToRemove, setUserToRemove] = useState<string | null>(null);

	const isOwner = !!useOrganizations().data?.find(
		(o) => o.id === organizationId,
	)?.isOwner;

	const joinedUsers = users.filter(
		(u) => u.status === OrganizationUserStatusEnum.Joined,
	);
	const pendingUsers = users.filter(
		(u) => u.status === OrganizationUserStatusEnum.Pending,
	);

	const [activeTab, setActiveTab] = useState<Tab>("joined");
	const [modalVisible, setModalVisible] = useState(false);

	if (isLoading || isPendingAuth) {
		return (
			<View style={styles.centered}>
				<MascotLoading />
			</View>
		);
	}

	const handleAdd = async (newUsers: User[]) => {
		await OrganizationApi.invite({
			token: token!,
			organizationId,
			userIds: newUsers.map((u) => u.id),
		});
		// Read again rather than added here: someone already invited or already
		// joined is skipped, and only the server knows who that left.
		await members.refetch();
		setModalVisible(false);
	};

	const handleRemove = async (userId: string) => {
		const { removed } = await OrganizationApi.removeMembers({
			token: token!,
			organizationId,
			userIds: [userId],
		});
		// Reconciled against what the server actually removed — it can be shorter
		// than what was sent, and dropping the rest here would hide members who
		// are still in.
		updateOrganizationMembers(organizationId, (list) =>
			list.filter((u) => !removed.includes(u.id)),
		);
	};

	const data = activeTab === "joined" ? joinedUsers : pendingUsers;

	return (
		<View style={styles.container}>
			<FlatList
				data={data}
				keyExtractor={(item) => item.id}
				contentContainerStyle={styles.list}
				renderItem={({ item }) => (
					<View
						surface="surface"
						style={[styles.item, { borderColor: colors.border }]}
					>
						<View
							surface="transparent"
							style={[styles.avatar, { backgroundColor: colors.primarySubtle }]}
						>
							<Text style={[styles.avatarText, { color: colors.primary }]}>
								{item.name.charAt(0).toUpperCase()}
							</Text>
						</View>
						<View surface="transparent" style={styles.info}>
							<Text style={styles.name}>{item.name}</Text>
							{activeTab === "pending" && (
								<Text
									style={[
										styles.pendingLabel,
										{ color: isDark ? colors.warning : "#D97706" },
									]}
								>
									{t("screens.organizationUsers.invitationSent")}
								</Text>
							)}
						</View>
						{isOwner && (
							<TouchableOpacity
								style={styles.removeButton}
								onPress={() => setUserToRemove(item.id)}
							>
								<Trash2 size={18} color={colors.danger} />
							</TouchableOpacity>
						)}
					</View>
				)}
				ListHeaderComponent={
					<View surface="transparent" style={styles.header}>
						<View surface="transparent" style={styles.tabs}>
							<TouchableOpacity
								style={[
									styles.tab,
									{ backgroundColor: isDark ? colors.surface : "#F3F4F6" },
									activeTab === "joined" && [
										styles.tabActive,
										{
											borderColor: colors.primary,
											backgroundColor: colors.primarySubtle,
										},
									],
								]}
								onPress={() => setActiveTab("joined")}
							>
								<Text
									style={[
										styles.tabText,
										activeTab === "joined" && { color: colors.primary },
									]}
								>
									{t("screens.organizationUsers.joined")}
								</Text>
								{joinedUsers.length > 0 && (
									<View
										surface="transparent"
										style={[
											styles.badge,
											{
												backgroundColor:
													activeTab === "joined"
														? colors.primary
														: colors.border,
											},
										]}
									>
										<Text
											style={[
												styles.badgeText,
												{
													color:
														activeTab === "joined" ? "#fff" : colors.textMuted,
												},
											]}
										>
											{joinedUsers.length}
										</Text>
									</View>
								)}
							</TouchableOpacity>

							<TouchableOpacity
								style={[
									styles.tab,
									{ backgroundColor: isDark ? colors.surface : "#F3F4F6" },
									activeTab === "pending" && [
										styles.tabActive,
										{
											borderColor: colors.primary,
											backgroundColor: colors.primarySubtle,
										},
									],
								]}
								onPress={() => setActiveTab("pending")}
							>
								<Text
									style={[
										styles.tabText,
										activeTab === "pending" && { color: colors.primary },
									]}
								>
									{t("screens.organizationUsers.pending")}
								</Text>
								{pendingUsers.length > 0 && (
									<View
										surface="transparent"
										style={[
											styles.badge,
											{
												backgroundColor:
													activeTab === "pending"
														? colors.primary
														: colors.border,
											},
										]}
									>
										<Text
											style={[
												styles.badgeText,
												{
													color:
														activeTab === "pending" ? "#fff" : colors.textMuted,
												},
											]}
										>
											{pendingUsers.length}
										</Text>
									</View>
								)}
							</TouchableOpacity>

							<TouchableOpacity
								style={[styles.addButton, { backgroundColor: colors.primary }]}
								onPress={() => setModalVisible(true)}
							>
								<Plus size={16} color="#fff" />
								<Text style={styles.addButtonText}>
									{t("screens.organizationUsers.add")}
								</Text>
							</TouchableOpacity>
						</View>
					</View>
				}
				ListEmptyComponent={
					<View surface="transparent" style={styles.emptyContainer}>
						<Users size={60} color={colors.border} />
						<Text variant="subheading" style={styles.emptyTitle}>
							{activeTab === "joined"
								? t("screens.organizationUsers.noMembersYet")
								: t("screens.organizationUsers.noPendingInvitations")}
						</Text>
						<Text variant="muted" style={styles.emptySubtitle}>
							{activeTab === "joined"
								? t("screens.organizationUsers.addMembersSubtitle")
								: t("screens.organizationUsers.invitedUsersSubtitle")}
						</Text>
					</View>
				}
			/>

			<UserSearchModal
				onAdd={(newUsers) => handleAdd(newUsers)}
				onVisibleChange={(v) => !v && setModalVisible(false)}
				visible={modalVisible}
			/>

			<ConfirmModal
				visible={userToRemove !== null}
				title={t("screens.organizationUsers.removeTitle")}
				description={t("screens.organizationUsers.removeDescription")}
				confirmLabel={t("screens.organizationUsers.remove")}
				variant="destructive"
				onConfirm={() => {
					if (userToRemove) handleRemove(userToRemove);
					setUserToRemove(null);
				}}
				onCancel={() => setUserToRemove(null)}
			/>
		</View>
	);
};

export default OrganizationMembersView;

const styles = StyleSheet.create({
	container: { flex: 1 },
	list: { padding: 16, paddingBottom: 40 },
	centered: {
		flex: 1,
		alignItems: "center",
		justifyContent: "center",
	},
	header: {
		marginBottom: 16,
	},
	tabs: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
	},
	tab: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		paddingHorizontal: 12,
		paddingVertical: 10,
		borderRadius: 12,
		borderWidth: 1.5,
		borderColor: "transparent",
	},
	tabActive: {
		// Border color handled in component inline style
	},
	tabText: {
		fontSize: 14,
		fontWeight: "700",
	},
	badge: {
		minWidth: 20,
		height: 20,
		borderRadius: 10,
		alignItems: "center",
		justifyContent: "center",
		paddingHorizontal: 4,
	},
	badgeText: {
		fontSize: 11,
		fontWeight: "800",
	},
	addButton: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
		paddingHorizontal: 12,
		paddingVertical: 10,
		borderRadius: 12,
		marginLeft: "auto",
	},
	addButtonText: {
		fontSize: 14,
		fontWeight: "700",
		color: "#fff",
	},
	item: {
		flexDirection: "row",
		alignItems: "center",
		gap: 14,
		padding: 14,
		borderRadius: 16,
		borderWidth: 1,
		marginBottom: 10,
	},
	avatar: {
		width: 44,
		height: 44,
		borderRadius: 22,
		alignItems: "center",
		justifyContent: "center",
	},
	avatarText: {
		fontSize: 18,
		fontWeight: "800",
	},
	info: { flex: 1 },
	name: {
		fontSize: 16,
		fontWeight: "700",
	},
	pendingLabel: {
		fontSize: 12,
		fontWeight: "600",
		marginTop: 2,
	},
	removeButton: {
		padding: 8,
	},
	emptyContainer: {
		alignItems: "center",
		paddingTop: 80,
		gap: 12,
	},
	emptyTitle: {
		marginTop: 8,
	},
	emptySubtitle: {
		textAlign: "center",
		paddingHorizontal: 40,
	},
});
