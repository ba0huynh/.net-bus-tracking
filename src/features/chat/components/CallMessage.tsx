import { router } from "expo-router";
import { PhoneIncoming, PhoneOutgoing } from "lucide-react-native";
import { StyleSheet, TouchableOpacity } from "react-native";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useTheme } from "@/hooks/contexts/theme.context";
import useTranslate from "@/hooks/translate.hook";
import DateServices, { toDate } from "@/services/date.service";
import type { ChatMessageType } from "../stores/chat.type";

/**
 * A "calling" message is a call log rather than something someone typed, so it
 * gets a pill instead of a bubble — aligned to whoever placed the call, and
 * tapping it calls back.
 */
export default function CallMessage({
	message,
	isOwn,
}: {
	message: ChatMessageType;
	isOwn: boolean;
}) {
	const { t } = useTranslate("view:chatCall.");
	const { colors } = useTheme();
	const Icon = isOwn ? PhoneOutgoing : PhoneIncoming;

	return (
		<View
			surface="transparent"
			style={[styles.row, isOwn ? styles.rowOwn : styles.rowOther]}
		>
			<TouchableOpacity
				onPress={() => router.push(`/chat/${message.chatId}/call`)}
				activeOpacity={0.7}
				accessibilityRole="button"
				accessibilityLabel={t("tapToCall")}
				style={[
					styles.pill,
					{ backgroundColor: colors.surface, borderColor: colors.border },
				]}
			>
				<View
					surface="transparent"
					style={[styles.iconBadge, { backgroundColor: colors.primarySubtle }]}
				>
					<Icon size={16} color={colors.primary} />
				</View>

				<View surface="transparent" style={styles.labels}>
					<Text variant="label" style={styles.title}>
						{t(isOwn ? "outgoingCall" : "incomingCall")}
					</Text>
					<Text variant="muted" style={styles.subtitle}>
						{t("tapToCall")}
					</Text>
				</View>

				<Text variant="muted" style={styles.time}>
					{DateServices.format({
						date: toDate(message.createdAt),
						template: "time",
					})}
				</Text>
			</TouchableOpacity>
		</View>
	);
}

const styles = StyleSheet.create({
	row: {
		marginBottom: 16,
	},
	rowOwn: {
		alignItems: "flex-end",
	},
	rowOther: {
		alignItems: "flex-start",
	},
	pill: {
		flexDirection: "row",
		alignItems: "center",
		gap: 10,
		maxWidth: "85%",
		paddingVertical: 8,
		paddingHorizontal: 12,
		borderRadius: 999,
		borderWidth: 1,
	},
	iconBadge: {
		width: 28,
		height: 28,
		borderRadius: 14,
		alignItems: "center",
		justifyContent: "center",
	},
	labels: {
		gap: 1,
	},
	title: {
		fontSize: 13,
	},
	subtitle: {
		fontSize: 11,
	},
	time: {
		fontSize: 11,
	},
});
