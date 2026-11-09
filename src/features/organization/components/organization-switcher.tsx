import { router } from "expo-router";
import { Building2, ChevronRight, User } from "lucide-react-native";
import { StyleSheet, TouchableOpacity } from "react-native";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { OrganizationUserStatusEnum } from "@/constants/DatabaseEnum";
import {
	useOrganizations,
	usePendingInvitationCount,
} from "@/features/organization/organization.query";
import { useTheme } from "@/hooks/contexts/theme.context";
import { useOrganizationStore } from "@/hooks/stores/employer/Organization";
import useTranslate from "@/hooks/translate.hook";

/**
 * Which organization's jobs the screen below is showing.
 *
 * A label rather than a picker: tapping opens the organizations list, and the
 * choice is made there. That screen already selects on tap, so a sheet here was
 * a second copy of the same list — and the list also carries invitations,
 * renaming and leaving, which the sheet had no room for.
 *
 * "Personal" is not a no-op: no organization means *jobs with no organization*,
 * not all of them. A member who never picks one sees an empty list and assumes
 * the app is broken, which is why this has to sit with the list rather than
 * somewhere in settings.
 */
export default function OrganizationSwitcher() {
	const { t } = useTranslate("view:organizations.");
	const { colors } = useTheme();

	const organizations = useOrganizations().data ?? [];
	const selected = useOrganizationStore((state) => state.selectedOrganization);
	const pendingInvitations = usePendingInvitationCount();

	// Only the ones actually usable: a pending invitation is not somewhere the
	// employer can work yet, and its jobs would not load.
	const available = organizations.filter(
		(o) => o.isOwner || o.status === OrganizationUserStatusEnum.Joined,
	);

	// With nowhere else these jobs could be coming from, saying "Personal" only
	// raises a question the employer does not have — unless someone has asked
	// them to join, in which case there is somewhere else and this is the only
	// thing on the screen that leads to it.
	if (available.length === 0 && pendingInvitations === 0) return null;

	return (
		<TouchableOpacity
			onPress={() => router.push("/organizations")}
			activeOpacity={0.7}
			accessibilityRole="button"
			accessibilityLabel={selected?.name ?? t("personal")}
			accessibilityHint={
				pendingInvitations > 0 ? t("switcherHintPending") : t("switcherHint")
			}
			style={[
				styles.trigger,
				{ borderColor: colors.border, backgroundColor: colors.surface },
			]}
		>
			{selected ? (
				<Building2 size={16} color={colors.primary} />
			) : (
				<User size={16} color={colors.primary} />
			)}
			<Text style={styles.triggerLabel} numberOfLines={1}>
				{selected?.name ?? t("personal")}
			</Text>
			{/* Beside the name, where it reads as "something about your organizations
          needs you" rather than as anything about the one you are in. The count
          is on the invitations screen; here it only has to be noticed. */}
			{pendingInvitations > 0 && (
				<View
					surface="transparent"
					style={[styles.badge, { backgroundColor: colors.warning }]}
				/>
			)}
			{/* Right, not down: this leaves for another screen rather than opening
          something in place. */}
			<ChevronRight size={16} color={colors.textMuted} />
		</TouchableOpacity>
	);
}

const styles = StyleSheet.create({
	trigger: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		borderWidth: 1,
		borderRadius: 10,
		paddingHorizontal: 12,
		height: 40,
		maxWidth: "60%",
	},
	triggerLabel: { flexShrink: 1, fontSize: 14, fontWeight: "600" },
	badge: { width: 8, height: 8, borderRadius: 4, flexShrink: 0 },
});
