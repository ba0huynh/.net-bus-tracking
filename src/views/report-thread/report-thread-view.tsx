import { router } from "expo-router";
import { ChevronLeft, FileText, LogIn, LogOut } from "lucide-react-native";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { type FlatList, KeyboardAvoidingView,  Pressable, StyleSheet} from "react-native";
import useResponsive from "@/hooks/responsive.hook";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import LoadingScreen from "@/components/screens/Loading";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useAuth } from "@/features/auth/hooks/auth.context";
import ChatInput from "@/features/chat/components/ChatInput";
import MessageListBody from "@/features/chat/components/MessageList";
import {
	reportConversationId,
	reportOriginId } from "@/features/chat/conversation-id";
import type {
	ChatMessageType,
	ChatRoomType } from "@/features/chat/stores/chat.type";
import { useChatMessageStore } from "@/features/chat/stores/chat-room.store";
import { useTheme } from "@/hooks/contexts/theme.context";
import usePlatform from "@/hooks/platform.hook";
import { formatDate } from "@/services/date.service";

export type ReportThreadContext = {
	reportId: string;
	/** check_in | check_out | report — for the pinned card. */
	type?: string;
	createdAt?: string;
	/** What the report said, if anything. */
	note?: string;
	/** The shift or job it belongs to. */
	title?: string;
	/** The report's photo or video, if it has one. */
	mediaUrl?: string;
	mediaType?: "photo" | "video";
	/** Who wrote it — the report is shown as their messages. */
	authorId?: string;
	authorName?: string;
	authorImage?: string;
};

/**
 * One report's discussion as a full chat room: the report pinned at the top,
 * then the same message list and input the chat rooms use — text, photos,
 * videos, replies, paste from the clipboard — between the worker and the
 * job's owner.
 */
export default function ReportThreadView({
	reportId,
	type,
	createdAt,
	note,
	title,
	mediaUrl,
	mediaType,
	authorId,
	authorName,
	authorImage }: ReportThreadContext) {
	const { t } = useTranslation();
	const { colors } = useTheme();
	const { isIOS } = usePlatform();
	const insets = useSafeAreaInsets();
	const { isDesktop } = useResponsive();
	const { token } = useAuth();
	const listRef = useRef<FlatList<ChatMessageType>>(null);
	const conversationId = reportConversationId(reportId);
	const [isLoaded, setIsLoaded] = useState(false);

	// What the chat components need to know about the "room": it is a two-person
	// conversation anyone on it may write in, with no calls and no settings.
	const room = useMemo(
		() =>
			({
				id: conversationId,
				name: t("components.reportThread.title"),
				image: "",
				type: "private",
				allowToMessage: true,
				messageDisabledBy: null,
				allowToCall: false,
				callDisabledBy: null,
				ownerId: "",
				onlyOwnerCanSend: false,
				rightToSendMessages: "member" }) as unknown as ChatRoomType,
		[conversationId, t],
	);

	// The newest page; older ones load as the list is scrolled up. Once loaded,
	// the store keeps it and replies arrive over the socket.
	useEffect(() => {
		if (!token) return;
		let active = true;
		useChatMessageStore
			.getState()
			.get(token, conversationId)
			.catch(() => {})
			.finally(() => active && setIsLoaded(true));
		return () => {
			active = false;
		};
	}, [token, conversationId]);

	const isCheckIn = type === "check_in";
	const isCheckOut = type === "check_out";
	const typeColor = isCheckIn
		? colors.success
		: isCheckOut
			? colors.primary
			: colors.warning;
	const TypeIcon = isCheckIn ? LogIn : isCheckOut ? LogOut : FileText;
	const typeLabel = isCheckIn
		? t("reportTypes.check_in")
		: isCheckOut
			? t("reportTypes.check_out")
			: t("reportTypes.report");

	// The report itself opens the conversation, as its author's messages: the
	// photo or video, then what it said (or what it was, when it said nothing).
	// Only on this device — the server has no such messages.
	useEffect(() => {
		if (!authorId) return;
		const sentAt = createdAt ? new Date(createdAt).getTime() : 0;
		const sender = {
			id: authorId,
			name: authorName ?? "",
			image: authorImage ?? "" };
		const base = {
			chatId: conversationId,
			reportId,
			isSent: true,
			replyToId: null,
			replyTo: null,
			sender };
		const origin: ChatMessageType[] = [];
		if (mediaUrl && mediaType) {
			origin.push({
				...base,
				id: reportOriginId(reportId, "media"),
				type: mediaType === "video" ? "video" : "image",
				body: mediaUrl,
				createdAt: new Date(sentAt).toISOString() });
		}
		const text = note?.trim() || (!mediaUrl ? typeLabel : "");
		if (text) {
			origin.push({
				...base,
				id: reportOriginId(reportId, "text"),
				type: "text",
				body: text,
				// Just after the file, so it reads as its caption.
				createdAt: new Date(sentAt + 1).toISOString() });
		}
		const ids = new Set(origin.map((m) => m.id));
		useChatMessageStore.setState((state) => ({
			messages: [...state.messages.filter((m) => !ids.has(m.id)), ...origin] }));
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [conversationId, authorId, mediaUrl, mediaType, note, createdAt]);

	return (
		<View style={[styles.container, { paddingBottom: insets.bottom }]}>
			<KeyboardAvoidingView
				style={styles.container}
				behavior={isIOS ? "padding" : undefined}
			>
				{isDesktop && (
					<View
						surface="surface"
						style={[styles.desktopHeader, { borderBottomColor: colors.border }]}
					>
						<Pressable
							onPress={() => (router.canGoBack() ? router.back() : router.replace("/"))}
							accessibilityRole="button"
							accessibilityLabel={t("common.back", { defaultValue: "Quay lại" })}
							style={styles.backButton}
						>
							<ChevronLeft size={24} color={colors.primary} />
						</Pressable>
						<Text variant="heading" style={styles.desktopHeaderTitle}>
							{t("components.reportThread.title")}
						</Text>
					</View>
				)}

				{/* Which report this is; the report itself is the first message below */}
				<View
					surface="surface"
					style={[styles.pinned, { borderBottomColor: colors.border }]}
				>
					<View surface="transparent" style={styles.pinnedHead}>
						<TypeIcon size={14} color={typeColor} />
						<View
							surface="transparent"
							style={[
								styles.typeBadge,
								{
									backgroundColor: typeColor + "18",
									borderColor: typeColor + "35" },
							]}
						>
							<Text style={[styles.typeBadgeText, { color: typeColor }]}>
								{typeLabel}
							</Text>
						</View>
						{!!createdAt && (
							<Text variant="caption" style={{ color: colors.textMuted }}>
								{formatDate({
									date: new Date(createdAt),
									template: "datetime" })}
							</Text>
						)}
					</View>
					{!!title && (
						<Text
							style={[styles.pinnedTitle, { color: colors.text }]}
							numberOfLines={1}
						>
							{title}
						</Text>
					)}
				</View>

				{isLoaded ? (
					<MessageListBody ref={listRef} chatRoom={room} />
				) : (
					<LoadingScreen />
				)}

				<ChatInput ref={listRef} chatId={conversationId} />
			</KeyboardAvoidingView>
		</View>
	);
}

const styles = StyleSheet.create({
	container: { flex: 1 },
	desktopHeader: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		paddingHorizontal: 12,
		paddingVertical: 12,
		borderBottomWidth: 1 },
	backButton: {
		width: 36,
		height: 36,
		borderRadius: 18,
		alignItems: "center",
		justifyContent: "center" },
	desktopHeaderTitle: {
		fontSize: 17,
		fontWeight: "700" },
	pinned: {
		paddingHorizontal: 16,
		paddingVertical: 10,
		gap: 4,
		borderBottomWidth: 1 },
	pinnedHead: { flexDirection: "row", alignItems: "center", gap: 8 },
	typeBadge: {
		paddingHorizontal: 8,
		paddingVertical: 2,
		borderRadius: 999,
		borderWidth: 1 },
	typeBadgeText: { fontSize: 12, fontWeight: "700" },
	pinnedTitle: { fontSize: 15, fontWeight: "700" } });
