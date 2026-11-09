import { Ban, Lock, Users, UserX } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import type { ChatType } from "@/common/types/entity.type";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useTheme } from "@/hooks/contexts/theme.context";

/**
 * Says why the send box is gone — and whose doing it was, so someone who turned
 * direct messages off themselves is not told the other person did.
 *
 * `disabledBy` comes from the server (`messageDisabledBy`). Null from a server
 * that does not send it yet: the old wording stands in.
 */
const ChatDisabledBanner = ({
	type,
	disabledBy,
}: {
	type: ChatType;
	disabledBy: "me" | "them" | "blocked" | "admins" | null;
}) => {
	const { colors } = useTheme();
	const { t } = useTranslation();

	const reason = disabledBy ?? (type === "group" ? "admins" : "them");
	const message = {
		me: t("components.chatInput.messagingDisabledByMe"),
		them: t("components.chatInput.userMessagingDisabled"),
		blocked: t("components.chatInput.messagingBlocked"),
		admins: t("components.chatInput.groupAdminsOnly"),
	}[reason];
	const Icon = { me: Lock, them: UserX, blocked: Ban, admins: Users }[reason];

	return (
		<View
			surface="surface"
			style={{
				flexDirection: "row",
				alignItems: "center",
				justifyContent: "center",
				gap: 8,
				paddingVertical: 14,
				paddingHorizontal: 16,
				borderTopWidth: 1,
				borderTopColor: colors.border,
			}}
		>
			<Icon size={16} color={colors.textMuted} />
			<Text
				variant="muted"
				style={{ fontSize: 14, flexShrink: 1, textAlign: "center" }}
			>
				{message}
			</Text>
		</View>
	);
};
export default ChatDisabledBanner;
