import { router } from "expo-router";
import { Users } from "lucide-react-native";
import { useTranslation } from "react-i18next";
import { StyleSheet, TouchableOpacity } from "react-native";
import type {
	ChatMessageType,
	ChatRoomType,
} from "@/features/chat/stores/chat.type";
import { useTheme } from "@/hooks/contexts/theme.context";
import DateServices, { toDate } from "@/services/date.service";
import Image from "./ui/image";
import Text from "./ui/text";
import View from "./ui/view";

/**
 * One conversation in the chat list: who, the last thing said, and when.
 *
 * A row of the list's card — the list draws the card, this draws the line
 * between rows when it is not the first.
 */
const ChatRoomTile = ({
	chat,
	lastMessage,
	showDivider = false,
	selected = false,
	onPress,
}: {
	chat: ChatRoomType;
	lastMessage: ChatMessageType | null;
	showDivider?: boolean;
	/** Highlighted as the open conversation in the split web layout. */
	selected?: boolean;
	/** Replaces opening the chat as its own screen. */
	onPress?: () => void;
}) => {
	const { t } = useTranslation();
	const { colors } = useTheme();
	const styles = makeStyles(colors);
	const isGroup = chat.type === "group";

	/** The time, with "Hôm qua" or the date in front when it was not today. */
	const when = (() => {
		if (!lastMessage) return "";
		const sent = toDate(lastMessage.createdAt);
		const days = Math.round(
			(new Date(sent).setHours(0, 0, 0, 0) - new Date().setHours(0, 0, 0, 0)) /
				86_400_000,
		);
		const time = DateServices.format({ template: "time", date: sent });
		if (days === 0) return time;
		if (days === -1) return `${t("screens.shiftList.yesterday")} ${time}`;
		return `${String(sent.getDate()).padStart(2, "0")}/${String(sent.getMonth() + 1).padStart(2, "0")} ${time}`;
	})();

	const getLastMessageText = () => {
		if (!lastMessage) return "";

		if (lastMessage.type === "image") {
			if (isGroup) {
				return t("screens.chat.sentAnImageGroup", {
					name: lastMessage.sender.name,
				});
			}
			return t("screens.chat.sentAnImage");
		}

		if (lastMessage.type === "video") {
			return isGroup
				? t("screens.chat.sentAVideoGroup", { name: lastMessage.sender.name })
				: t("screens.chat.sentAVideo");
		}

		if (isGroup) {
			return `${lastMessage.sender.name}: ${lastMessage.body}`;
		}
		return lastMessage.body;
	};

	return (
		<TouchableOpacity
			style={[
				styles.row,
				showDivider && styles.divider,
				selected && { backgroundColor: colors.primaryMuted },
			]}
			activeOpacity={0.7}
			onPress={onPress ?? (() => router.push(`/chat/${chat.id}`))}
		>
			<View surface="transparent" style={styles.avatarContainer}>
				<Image source={chat.image} style={styles.avatar} />
				{isGroup && (
					<View surface="transparent" style={styles.groupIndicator}>
						<Users size={10} color="#fff" />
					</View>
				)}
			</View>

			<View surface="transparent" style={styles.content}>
				<View surface="transparent" style={styles.headerRow}>
					<Text style={[styles.name, { color: colors.text }]} numberOfLines={1}>
						{chat.name}
					</Text>
					{lastMessage && (
						<Text variant="muted" style={styles.time}>
							{when}
						</Text>
					)}
				</View>
				{lastMessage && (
					<Text variant="muted" style={styles.lastMessage} numberOfLines={1}>
						{getLastMessageText()}
					</Text>
				)}
			</View>
		</TouchableOpacity>
	);
};

export default ChatRoomTile;

const makeStyles = (colors: ReturnType<typeof useTheme>["colors"]) =>
	StyleSheet.create({
		row: {
			flexDirection: "row",
			alignItems: "center",
			gap: 12,
			paddingHorizontal: 16,
			paddingVertical: 12,
		},
		divider: {
			borderTopWidth: StyleSheet.hairlineWidth,
			borderTopColor: colors.border,
		},
		avatarContainer: { position: "relative" },
		avatar: { width: 48, height: 48, borderRadius: 24 },
		groupIndicator: {
			position: "absolute",
			bottom: -2,
			right: -2,
			width: 20,
			height: 20,
			borderRadius: 10,
			alignItems: "center",
			justifyContent: "center",
			backgroundColor: colors.primary,
			borderWidth: 2,
			borderColor: colors.surface,
		},
		content: { flex: 1, minWidth: 0, gap: 3 },
		headerRow: { flexDirection: "row", alignItems: "center", gap: 8 },
		name: { flex: 1, fontSize: 15, fontWeight: "700" },
		time: { fontSize: 12 },
		lastMessage: { fontSize: 13 },
	});
