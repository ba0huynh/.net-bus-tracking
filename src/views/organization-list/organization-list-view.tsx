import { FlashList } from "@shopify/flash-list";
import { useRouter } from "expo-router";
import {
	Bell,
	Building2,
	ChevronRight,
	LogOut,
	Mail,
	Plus,
	Trash2,
	Users,
} from "lucide-react-native";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, TouchableOpacity } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { shadow } from "@/common/styles/shadow";
import { ConfirmModal } from "@/components/modals/Confirm";
import LoadingScreen from "@/components/screens/Loading";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { OrganizationUserStatusEnum } from "@/constants/DatabaseEnum";
import { useAuth } from "@/features/auth/hooks/auth.context";
import OrganizationApi from "@/features/organization/organization.api";
import { updateOrganizations } from "@/features/organization/organization.keys";
import { useOrganizations } from "@/features/organization/organization.query";
import { useTheme } from "@/hooks/contexts/theme.context";
import usePlatform from "@/hooks/platform.hook";
import { useOrganizationStore } from "@/hooks/stores/employer/Organization";

const OrganizationListView = () => {
	const { t } = useTranslation();
	const insets = useSafeAreaInsets();
	const { isIOS } = usePlatform();
	const router = useRouter();
	const { colors, isDark } = useTheme();
	const {
		state: { isLoading: isPendingAuth },
		token,
	} = useAuth();
	const list = useOrganizations();
	const organizations = list.data ?? [];
	// A read that failed counts as done: an empty screen with its buttons is
	// more use than a spinner that never ends.
	const wasLoaded = list.data !== undefined || list.isError || !token;
	const selectedOrganization = useOrganizationStore(
		(state) => state.selectedOrganization,
	);
	const select = useOrganizationStore((state) => state.select);

	/** Deletes an organization the user owns, or leaves one they joined. */
	const remove = async (organizationId: string) => {
		// Off the list at once, as before.
		updateOrganizations((orgs) => orgs.filter((o) => o.id !== organizationId));
		// Not left selected: its jobs are gone with it, and the home screen would
		// show an empty list under a name that no longer exists.
		if (selectedOrganization?.id === organizationId) select(null);
		await OrganizationApi.deleteOrLeave({ token: token!, organizationId });
	};

	const [orgToDelete, setOrgToDelete] = useState<string | null>(null);

	const pendingOrganizations = organizations.filter(
		(o) => o.status === OrganizationUserStatusEnum.Pending,
	);
	const joinedOrganizations = organizations.filter(
		(o) => o.status !== OrganizationUserStatusEnum.Pending,
	);

	if ((!wasLoaded || isPendingAuth) && token) return <LoadingScreen />;

	const orgToDeleteData = joinedOrganizations.find((o) => o.id === orgToDelete);

	return (
		<View style={styles.container}>
			{/* iOS gets the stack header from the organizations layout; on Android
          there is none, so the title block clears the status bar itself. */}
			<View
				surface="transparent"
				style={[styles.header, { paddingTop: 16 + (isIOS ? 0 : insets.top) }]}
			>
				<View surface="transparent" style={styles.headerText}>
					<Text variant="subheading" style={styles.headerTitle}>
						{t("view:organizations.title")}
					</Text>
					<Text variant="muted" style={styles.headerDescription}>
						{t("view:organizations.switcherDescription")}
					</Text>
				</View>

				{/* Always here, unlike the banner below, which only appears when
            something is waiting. Invitations you already declined live behind
            this screen, and with no pending ones there was nothing on this
            page that reached them. */}
				<TouchableOpacity
					onPress={() => router.push("/organizations/invitations")}
					activeOpacity={0.7}
					accessibilityRole="button"
					style={[styles.invitationsBtn, { borderColor: colors.border }]}
				>
					<Mail size={14} color={colors.textMuted} />
					<Text
						style={[styles.invitationsBtnText, { color: colors.textMuted }]}
					>
						{t("view:organizations.invitations")}
					</Text>
					{pendingOrganizations.length > 0 && (
						<View
							surface="transparent"
							style={[
								styles.invitationsBadge,
								{ backgroundColor: colors.warning },
							]}
						>
							<Text style={styles.invitationsBadgeText}>
								{pendingOrganizations.length}
							</Text>
						</View>
					)}
				</TouchableOpacity>
			</View>

			<FlashList
				data={joinedOrganizations}
				keyExtractor={(item) => item.id}
				contentContainerStyle={styles.list}
				ItemSeparatorComponent={() => (
					<View surface="transparent" style={{ height: 10 }} />
				)}
				ListHeaderComponent={
					<View surface="transparent">
						<TouchableOpacity
							style={[
								styles.item,
								{ backgroundColor: colors.surface, borderColor: colors.border },
								selectedOrganization === null && [
									styles.itemSelected,
									{
										backgroundColor: colors.primarySubtle,
										borderColor: colors.primary,
									},
								],
								styles.headerItem,
							]}
							onPress={() => select(null)}
							activeOpacity={0.7}
						>
							<View
								surface="transparent"
								style={[
									styles.orgIcon,
									{ backgroundColor: isDark ? colors.border : "#F3F4F6" },
									selectedOrganization === null && {
										backgroundColor: isDark
											? colors.primary
											: colors.primary + "20",
									},
								]}
							>
								<Users
									size={18}
									color={
										selectedOrganization === null
											? colors.primary
											: colors.textMuted
									}
								/>
							</View>
							<Text
								style={[
									styles.itemText,
									selectedOrganization === null && {
										color: colors.primary,
										fontWeight: "700",
									},
								]}
							>
								{t("screens.organizations.personal")}
							</Text>
							{selectedOrganization === null && (
								<View
									surface="transparent"
									style={[
										styles.selectedDot,
										{ backgroundColor: colors.primary },
									]}
								/>
							)}
						</TouchableOpacity>

						{pendingOrganizations.length > 0 && (
							<TouchableOpacity
								style={[
									styles.pendingBanner,
									{
										backgroundColor: isDark ? colors.warning + "20" : "#FFFBEB",
										borderColor: isDark ? colors.warning : "#FDE68A",
									},
								]}
								// The invitations screen rather than a sheet here: it carries
								// who is asking, which this list does not have, and it is where
								// the invite notification lands.
								onPress={() => router.push("/organizations/invitations")}
								activeOpacity={0.8}
							>
								<View surface="transparent" style={styles.pendingBannerLeft}>
									<Bell size={16} color={isDark ? colors.warning : "#D97706"} />
									<Text
										style={[
											styles.pendingBannerText,
											{ color: isDark ? colors.warning : "#D97706" },
										]}
									>
										{pendingOrganizations.length}{" "}
										{t("screens.organizations.pendingInvitation", {
											count: pendingOrganizations.length,
										})}
									</Text>
								</View>
								<ChevronRight
									size={14}
									color={isDark ? colors.warning : "#D97706"}
								/>
							</TouchableOpacity>
						)}
					</View>
				}
				renderItem={({ item: org }) => {
					const isSelected = org.id === selectedOrganization?.id;
					return (
						<TouchableOpacity
							style={[
								styles.item,
								{ backgroundColor: colors.surface, borderColor: colors.border },
								isSelected && {
									backgroundColor: isDark
										? colors.primary + "15"
										: colors.primarySubtle,
									borderColor: colors.primary,
								},
							]}
							onPress={() => select(org)}
							activeOpacity={0.7}
						>
							<View
								surface="transparent"
								style={[
									styles.orgIcon,
									{ backgroundColor: isDark ? colors.border : "#F3F4F6" },
									isSelected && {
										backgroundColor: isDark
											? colors.primary
											: colors.primary + "20",
									},
								]}
							>
								<Building2
									size={18}
									color={isSelected ? colors.primary : colors.textMuted}
								/>
							</View>
							<Text
								style={[
									styles.itemText,
									isSelected && { color: colors.primary, fontWeight: "700" },
								]}
							>
								{org.name}
							</Text>

							{org.isOwner && (
								<View
									surface="transparent"
									style={[
										styles.ownerBadge,
										{
											backgroundColor: colors.successSubtle,
											borderColor: colors.success + "40",
										},
									]}
								>
									<Text
										style={[styles.ownerBadgeText, { color: colors.success }]}
									>
										{t("screens.organizations.owner")}
									</Text>
								</View>
							)}

							<TouchableOpacity
								style={[styles.usersButton, { borderLeftColor: colors.border }]}
								onPress={() => router.push(`/organizations/${org.id}`)}
							>
								<Users size={16} color={colors.textMuted} />
							</TouchableOpacity>

							<TouchableOpacity
								style={[
									styles.deleteButton,
									{
										backgroundColor: colors.danger + "10",
										borderColor: colors.danger + "30",
									},
								]}
								onPress={() => setOrgToDelete(org.id)}
							>
								{org.isOwner ? (
									<Trash2 size={16} color={colors.danger} />
								) : (
									<LogOut size={16} color={colors.danger} />
								)}
							</TouchableOpacity>
						</TouchableOpacity>
					);
				}}
				ListEmptyComponent={
					<View surface="transparent" style={styles.emptyContainer}>
						<Building2 size={60} color={colors.border} />
						<Text variant="subheading" style={styles.emptyTitle}>
							{t("screens.organizations.noOrganizations")}
						</Text>
						<Text variant="muted" style={styles.emptySubtitle}>
							{t("screens.organizations.createFirstOrganization")}
						</Text>
					</View>
				}
			/>

			<View
				surface="surface"
				style={[
					styles.footer,
					{ paddingBottom: insets.bottom + 12, borderTopColor: colors.border },
				]}
			>
				<TouchableOpacity
					style={[
						styles.addButton,
						{
							backgroundColor: colors.primary,
							...shadow({
								color: colors.primary,
								offsetX: 0,
								offsetY: 4,
								opacity: 0.2,
								blur: 8,
								elevation: 4,
							}),
						},
					]}
					onPress={() => router.push("/organizations/new")}
					activeOpacity={0.85}
				>
					<Plus size={20} color="#fff" />
					<Text style={styles.addButtonText}>
						{t("screens.organizations.addOrganization")}
					</Text>
				</TouchableOpacity>
			</View>

			<ConfirmModal
				visible={orgToDelete !== null}
				title={
					orgToDeleteData?.isOwner
						? t("screens.organizations.deleteOrganizationTitle")
						: t("screens.organizations.leaveOrganizationTitle")
				}
				description={
					orgToDeleteData?.isOwner
						? t("screens.organizations.deleteOrganizationDescription")
						: t("screens.organizations.leaveOrganizationDescription")
				}
				confirmLabel={
					orgToDeleteData?.isOwner
						? t("screens.organizations.delete")
						: t("screens.organizations.leave")
				}
				variant="destructive"
				onConfirm={() => {
					if (orgToDelete) remove(orgToDelete);
					setOrgToDelete(null);
				}}
				onCancel={() => setOrgToDelete(null)}
			/>
		</View>
	);
};

export default OrganizationListView;

const styles = StyleSheet.create({
	container: { flex: 1 },
	header: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		paddingHorizontal: 16,
		paddingBottom: 4,
	},
	headerText: { flex: 1, gap: 2 },
	headerTitle: { fontSize: 18 },
	headerDescription: { fontSize: 13 },
	invitationsBtn: {
		flexDirection: "row",
		alignItems: "center",
		gap: 6,
		paddingHorizontal: 10,
		paddingVertical: 6,
		borderRadius: 999,
		borderWidth: 1,
		flexShrink: 0,
	},
	invitationsBtnText: { fontSize: 12, fontWeight: "600" },
	invitationsBadge: {
		minWidth: 18,
		height: 18,
		borderRadius: 9,
		paddingHorizontal: 5,
		alignItems: "center",
		justifyContent: "center",
	},
	invitationsBadgeText: { fontSize: 11, fontWeight: "800", color: "#fff" },
	list: { padding: 16 },
	headerItem: { marginBottom: 12 },
	item: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		paddingVertical: 14,
		paddingHorizontal: 16,
		borderRadius: 16,
		borderWidth: 1.5,
	},
	itemSelected: {
		borderWidth: 2,
	},
	orgIcon: {
		width: 40,
		height: 40,
		borderRadius: 12,
		alignItems: "center",
		justifyContent: "center",
	},
	itemText: {
		flex: 1,
		fontSize: 16,
	},
	selectedDot: {
		width: 8,
		height: 8,
		borderRadius: 4,
	},
	ownerBadge: {
		paddingHorizontal: 8,
		paddingVertical: 3,
		borderRadius: 6,
		borderWidth: 1,
	},
	ownerBadgeText: {
		fontSize: 10,
		fontWeight: "800",
		textTransform: "uppercase",
	},
	usersButton: {
		paddingLeft: 12,
		borderLeftWidth: 1,
		height: 24,
		justifyContent: "center",
	},
	deleteButton: {
		width: 36,
		height: 36,
		borderRadius: 10,
		alignItems: "center",
		justifyContent: "center",
		borderWidth: 1,
	},
	pendingBanner: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "space-between",
		paddingVertical: 14,
		paddingHorizontal: 16,
		borderRadius: 14,
		borderWidth: 1,
		marginBottom: 16,
	},
	pendingBannerLeft: {
		flexDirection: "row",
		alignItems: "center",
		gap: 10,
	},
	pendingBannerText: {
		fontSize: 14,
		fontWeight: "700",
	},
	emptyContainer: {
		alignItems: "center",
		paddingTop: 80,
		gap: 12,
	},
	emptyTitle: { marginTop: 8 },
	emptySubtitle: {
		textAlign: "center",
		paddingHorizontal: 40,
	},
	footer: {
		padding: 16,
		borderTopWidth: 1,
	},
	addButton: {
		flexDirection: "row",
		alignItems: "center",
		justifyContent: "center",
		gap: 10,
		paddingVertical: 16,
		borderRadius: 16,
	},
	addButtonText: {
		color: "#fff",
		fontSize: 16,
		fontWeight: "800",
	},
});
