import { FlashList } from "@shopify/flash-list";
import { router } from "expo-router";
import { Building2, EyeOff } from "lucide-react-native";
import {
	RefreshControl,
	ScrollView,
	StyleSheet,
	TouchableOpacity,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { formatExitAt } from "@/components/employer/worker-exit-history";
import MascotLoading from "@/components/mascot/mascot-loading";
import EmptyState from "@/components/screens/Empty";
import LoginPromptScreen from "@/components/screens/LoginPrompt";
import { Button } from "@/components/ui/button";
import Image from "@/components/ui/image";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import type { OrganizationInvitationType } from "@/features/organization/organization.type";
import { useTheme } from "@/hooks/contexts/theme.context";
import usePlatform from "@/hooks/platform.hook";
import useTranslate from "@/hooks/translate.hook";
import useOrganizationInvitationView from "./organization-invitation-view.hook";

/**
 * One invitation, with whichever answers are left on it.
 *
 * The owner's name carries the card rather than the organization's: an
 * invitation from a name you recognise is a different decision from one out of
 * nowhere, and the organization name alone does not say which this is.
 */
function InvitationCard({
	invitation,
	declined,
	loading,
	onAccept,
	onDecline,
}: {
	invitation: OrganizationInvitationType;
	declined: boolean;
	loading: boolean;
	onAccept: () => void;
	onDecline: () => void;
}) {
	const { t } = useTranslate("view:organizationInvitations.");
	const { colors, isDark } = useTheme();

	return (
		<View
			surface="surface"
			style={[styles.card, { borderColor: colors.border }]}
		>
			<View surface="transparent" style={styles.cardHeader}>
				{invitation.ownerImage ? (
					<Image source={invitation.ownerImage} style={styles.avatar} />
				) : (
					<View
						surface="transparent"
						style={[
							styles.avatar,
							styles.avatarFallback,
							{ backgroundColor: isDark ? colors.border : "#F3F4F6" },
						]}
					>
						<Building2 size={18} color={colors.textMuted} />
					</View>
				)}
				<View surface="transparent" style={styles.cardHeading}>
					<Text variant="subheading" style={styles.orgName} numberOfLines={1}>
						{invitation.name}
					</Text>
					<Text style={[styles.invitedBy, { color: colors.textMuted }]}>
						{t("invitedBy", { name: invitation.ownerName })}
					</Text>
					{/* When they said no, in the same 24-hour format the worker exit
              history uses — the two screens answer the same kind of question. */}
					{!!invitation.declineAt && (
						<Text style={[styles.declinedAt, { color: colors.textMuted }]}>
							{t("declinedAt", { at: formatExitAt(invitation.declineAt) })}
						</Text>
					)}
				</View>
			</View>

			{/* What joining actually means, said once per card: the decision is not
          obvious from a name, and it is the same for every organization. */}
			<Text style={[styles.explainer, { color: colors.textMuted }]}>
				{t("explainer")}
			</Text>

			<View surface="transparent" style={styles.actions}>
				{/* No refusal on the declined side: they already refused, and doing it
            again would change nothing. Accepting is the only move left. */}
				{!declined && (
					<Button
						onPress={onDecline}
						variant="outline"
						size="sm"
						disabled={loading}
						style={[styles.declineBtn, { borderColor: colors.border }]}
						label={t("decline")}
						textStyle={[styles.declineLabel, { color: colors.textMuted }]}
					/>
				)}
				<Button
					onPress={onAccept}
					size="sm"
					loading={loading}
					style={styles.acceptBtn}
					label={declined ? t("acceptAnyway") : t("accept")}
					textStyle={styles.acceptLabel}
				/>
			</View>
		</View>
	);
}

/**
 * The invitations screen, for either side of the line.
 *
 * `declined` picks the side, the way the hidden-workers screen is the other
 * side of the pending queue: off, the invitations waiting on an answer; on, the
 * ones already turned down, kept because changing your mind should not need the
 * owner to ask again.
 */
const OrganizationInvitationView = ({
	declined = false,
}: {
	declined?: boolean;
} = {}) => {
	const { t } = useTranslate("view:organizationInvitations.");
	const { colors } = useTheme();
	const { isIOS } = usePlatform();
	const insets = useSafeAreaInsets();
	const {
		isSignedIn,
		invitations,
		isLoading,
		isRefreshing,
		hasFailed,
		refresh,
		reload,
		accept,
		decline,
		isAnswering,
	} = useOrganizationInvitationView({ declined });

	if (!isSignedIn) return <LoginPromptScreen />;

	// iOS gets the stack header from the organizations layout; Android has none,
	// so the title block clears the status bar itself.
	const contentPadding = {
		paddingTop: 8,
		paddingBottom: 16 + insets.bottom,
	};

	const header = (
		<View
			surface="transparent"
			style={[styles.header, { paddingTop: 16 + (isIOS ? 0 : insets.top) }]}
		>
			<View surface="transparent" style={styles.headerText}>
				<Text variant="subheading" style={styles.headerTitle}>
					{declined ? t("declinedTitle") : t("title")}
				</Text>
				<Text variant="muted" style={styles.headerDescription}>
					{declined ? t("declinedDescription") : t("description")}
				</Text>
			</View>

			{/* The other side of the same queue, reached the same way the pending
          workers screen reaches its hidden list. Only from the waiting side —
          from the declined list, back is where the pending ones are. */}
			{!declined && (
				<TouchableOpacity
					onPress={() => router.push("/organizations/invitations/declined")}
					activeOpacity={0.7}
					accessibilityRole="button"
					style={[styles.declinedBtn, { borderColor: colors.border }]}
				>
					<EyeOff size={14} color={colors.textMuted} />
					<Text style={[styles.declinedBtnText, { color: colors.textMuted }]}>
						{t("declinedShort")}
					</Text>
				</TouchableOpacity>
			)}
		</View>
	);

	// A ScrollView rather than FlashList's ListEmptyComponent: an empty list has
	// nothing to pull against, so the refresh gesture never fires and there is no
	// way back from a failed load without leaving the screen.
	const empty = (
		<ScrollView
			contentContainerStyle={[styles.emptyContent, contentPadding]}
			alwaysBounceVertical
			refreshControl={
				<RefreshControl
					refreshing={isRefreshing}
					onRefresh={refresh}
					tintColor={colors.primary}
					colors={[colors.primary]}
				/>
			}
		>
			<EmptyState
				icon={
					hasFailed
						? "cloud-offline-outline"
						: declined
							? "eye-off-outline"
							: "mail-outline"
				}
				title={
					hasFailed
						? t("loadFailedTitle")
						: declined
							? t("emptyDeclinedTitle")
							: t("emptyTitle")
				}
				description={
					hasFailed
						? t("loadFailedDescription")
						: declined
							? t("emptyDeclinedDescription")
							: t("emptyDescription")
				}
				// EmptyState is flex:1 and centres itself, so the retry has to be its
				// own action — appended after it, it would sink to the bottom of the
				// screen away from the message it belongs to.
				actionLabel={hasFailed ? t("retry") : undefined}
				onAction={hasFailed ? reload : undefined}
			/>
		</ScrollView>
	);

	return (
		<View style={styles.container}>
			{header}
			{isLoading ? (
				<View surface="transparent" style={styles.centered}>
					<MascotLoading />
				</View>
			) : invitations.length === 0 ? (
				empty
			) : (
				<FlashList
					data={invitations}
					keyExtractor={(item) => item.organizationId}
					contentContainerStyle={{ ...styles.list, ...contentPadding }}
					ItemSeparatorComponent={Separator}
					onRefresh={refresh}
					refreshing={isRefreshing}
					renderItem={({ item }) => (
						<InvitationCard
							invitation={item}
							declined={declined}
							loading={isAnswering(item.organizationId)}
							onAccept={() => accept(item.organizationId)}
							onDecline={() => decline(item.organizationId)}
						/>
					)}
				/>
			)}
		</View>
	);
};

function Separator() {
	return <View surface="transparent" style={{ height: 12 }} />;
}

export default OrganizationInvitationView;

const styles = StyleSheet.create({
	container: { flex: 1 },
	header: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		paddingHorizontal: 16,
		paddingBottom: 8,
	},
	headerText: { flex: 1, gap: 2 },
	headerTitle: { fontSize: 18 },
	headerDescription: { fontSize: 13 },
	declinedBtn: {
		flexDirection: "row",
		alignItems: "center",
		gap: 5,
		paddingHorizontal: 10,
		paddingVertical: 6,
		borderRadius: 999,
		borderWidth: 1,
		flexShrink: 0,
	},
	declinedBtnText: { fontSize: 12, fontWeight: "600" },

	list: { paddingHorizontal: 16 },
	// flexGrow, not flex: the content must fill the viewport so EmptyState's own
	// flex:1 can centre itself in it.
	emptyContent: { flexGrow: 1, paddingHorizontal: 16 },
	centered: { flex: 1, alignItems: "center", justifyContent: "center" },

	card: {
		borderWidth: 1,
		borderRadius: 16,
		padding: 16,
		gap: 12,
	},
	cardHeader: { flexDirection: "row", alignItems: "center", gap: 12 },
	avatar: { width: 40, height: 40, borderRadius: 20 },
	avatarFallback: { alignItems: "center", justifyContent: "center" },
	cardHeading: { flex: 1, gap: 2 },
	orgName: { fontSize: 16 },
	invitedBy: { fontSize: 13 },
	declinedAt: { fontSize: 12 },
	explainer: { fontSize: 12, lineHeight: 17 },

	actions: { flexDirection: "row", gap: 10 },
	declineBtn: { flex: 1, borderWidth: 1.5, borderRadius: 12 },
	declineLabel: { fontSize: 14, fontWeight: "600" },
	acceptBtn: { flex: 2, borderRadius: 12 },
	acceptLabel: { fontSize: 14, fontWeight: "700" },
});
