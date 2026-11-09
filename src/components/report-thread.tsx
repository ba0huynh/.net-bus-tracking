import { router } from "expo-router";
import { ChevronRight, MessageSquare } from "lucide-react-native";
import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { StyleSheet, TouchableOpacity } from "react-native";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import type { ChatMessageType } from "@/features/chat/stores/chat.type";
import { useReportThreadCounts } from "@/features/report-thread/report-thread.store";
import { useSocket } from "@/features/socket/socket.context";
import { SocketEvents } from "@/features/socket/socket.type";
import { useTheme } from "@/hooks/contexts/theme.context";

/**
 * The way into a report's discussion: one row under the report with the reply
 * count, opening the discussion as a room of its own. The count follows new
 * replies live, from either side, while the list stays on screen.
 */
export default function ReportThread({
	reportId,
	initialCount = 0,
	type,
	createdAt,
	note,
	title,
	mediaUrl,
	mediaType,
	author,
}: {
	reportId: string;
	initialCount?: number;
	/** The report itself, for the room's pinned card. */
	type?: string;
	createdAt?: string;
	note?: string | null;
	title?: string | null;
	mediaUrl?: string | null;
	mediaType?: "photo" | "video" | null;
	/** Who wrote the report: its messages are shown as theirs. */
	author?: { id: string; name: string; image?: string | null };
}) {
	const { t } = useTranslation();
	const { colors } = useTheme();
	const { socket } = useSocket();
	const extra = useReportThreadCounts((s) => s.extra[reportId] ?? 0);
	const noteNew = useReportThreadCounts((s) => s.noteNew);
	const reset = useReportThreadCounts((s) => s.reset);
	const count = initialCount + extra;

	// A re-read list already counts everything said so far.
	useEffect(() => reset(reportId), [initialCount, reportId, reset]);

	// Replies from the other side while this row is on screen.
	useEffect(() => {
		const onMessage = (data: unknown) => {
			const message = data as ChatMessageType;
			if (message?.reportId === reportId) noteNew(reportId, message.id);
		};
		socket.on(SocketEvents.CHAT_MESSAGE, onMessage);
		return () => socket.off(SocketEvents.CHAT_MESSAGE, onMessage);
	}, [socket, reportId, noteNew]);

	function open() {
		const params = new URLSearchParams();
		if (type) params.set("type", type);
		if (createdAt) params.set("createdAt", createdAt);
		if (note) params.set("note", note.slice(0, 300));
		if (title) params.set("title", title);
		if (mediaUrl && mediaType) {
			params.set("mediaUrl", mediaUrl);
			params.set("mediaType", mediaType);
		}
		if (author) {
			params.set("authorId", author.id);
			params.set("authorName", author.name);
			if (author.image) params.set("authorImage", author.image);
		}
		const query = params.toString();
		router.push(
			`/report-thread/${encodeURIComponent(reportId)}${query ? `?${query}` : ""}` as never,
		);
	}

	return (
		<TouchableOpacity
			onPress={open}
			activeOpacity={0.7}
			accessibilityRole="button"
			style={[
				styles.row,
				{ borderColor: colors.border, backgroundColor: colors.surface },
			]}
		>
			<View
				surface="transparent"
				style={[styles.icon, { backgroundColor: colors.primary + "14" }]}
			>
				<MessageSquare size={15} color={colors.primary} />
			</View>
			<Text style={[styles.label, { color: colors.text }]}>
				{t("components.reportThread.title")}
			</Text>
			<Text variant="muted" style={styles.count}>
				{count > 0
					? t("components.reportThread.replies", { count })
					: t("components.reportThread.reply")}
			</Text>
			<ChevronRight size={16} color={colors.textMuted} />
		</TouchableOpacity>
	);
}

const styles = StyleSheet.create({
	row: {
		flexDirection: "row",
		alignItems: "center",
		gap: 10,
		marginTop: 10,
		paddingHorizontal: 12,
		paddingVertical: 10,
		borderRadius: 12,
		borderWidth: 1,
	},
	icon: {
		width: 28,
		height: 28,
		borderRadius: 14,
		alignItems: "center",
		justifyContent: "center",
	},
	label: { flex: 1, fontSize: 14, fontWeight: "600" },
	count: { fontSize: 13 },
});
