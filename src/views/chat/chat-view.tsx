import { FlashList } from "@shopify/flash-list";
import { router } from "expo-router";
import {
	MessageCircle,
	Search,
	SquarePen,
	UserPlus,
	X,
} from "lucide-react-native";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
	Platform,
	RefreshControl,
	ScrollView,
	StyleSheet,
	TextInput,
	TouchableOpacity,
	useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FONT } from "@/common/styles/font";
import ChatRoomTile from "@/components/ChatRoomTile";
import MascotLoading from "@/components/mascot/mascot-loading";
import LoginPromptScreen from "@/components/screens/LoginPrompt";
import Text from "@/components/ui/text";
import View from "@/components/ui/view";
import { useAuth } from "@/features/auth/hooks/auth.context";
import type { ChatMessageType } from "@/features/chat/stores/chat.type";
import {
	useChatMessageStore,
	useChatRoomStore,
} from "@/features/chat/stores/chat-room.store";
import { useTheme } from "@/hooks/contexts/theme.context";
import { toDate } from "@/services/date.service";
import ChatRoomView from "@/views/chat-room/chat-room-view";

type TabType = "all" | "private" | "group";

// ─── Main page ────────────────────────────────────────────────────────────────
const ChatView = () => {
	const { t } = useTranslation();
	const { colors, isDark } = useTheme();
	const {
		state: { auth },
	} = useAuth();
	const [searchQuery, setSearchQuery] = useState("");
	const [activeTab, setActiveTab] = useState<TabType>("all");
	// Wide browser: conversation list on the left, the open chat on the right (like Zalo web).
	const { width: windowWidth } = useWindowDimensions();
	const isWideWeb = Platform.OS === "web" && windowWidth >= 900;
	const [selectedChatId, setSelectedChatId] = useState<string | null>(null);
	const chatRooms = useChatRoomStore((state) => state.chats);
	const messages = useChatMessageStore((state) => state.messages);
	const insets = useSafeAreaInsets();
	const styles = makeStyles(colors);
	const wasLoaded = useChatRoomStore((state) => state.wasLoaded);
	const isFetching = useChatRoomStore((state) => state.isLoading);
	// The loading state only while there is nothing to show: before the first
	// load (including the gap before the effect fires), or a fetch with no
	// conversations yet. A refresh keeps the list on screen.
	const isLoading =
		!!auth && (!wasLoaded || (isFetching && chatRooms.length === 0));
	const [isRefreshing, setIsRefreshing] = useState(false);
	useEffect(() => {
		if (!auth) return;
		useChatRoomStore.getState().get(auth.session.token);
	}, [auth]);

	/** `reset`, or the store would answer from the list it already has. */
	async function handleRefresh() {
		if (!auth) return;
		setIsRefreshing(true);
		try {
			await useChatRoomStore.getState().get(auth.session.token, true);
		} finally {
			setIsRefreshing(false);
		}
	}

	/** Every conversation worth listing, newest message first, before the tab and search. */
	const conversations = useMemo(() => {
		const latestMessageMap: Record<string, ChatMessageType | null> = {};
		messages.forEach((msg) => {
			if (!msg.chatId) return;
			const existing = latestMessageMap[msg.chatId];
			if (
				!existing ||
				toDate(msg.createdAt).getTime() > toDate(existing.createdAt).getTime()
			) {
				latestMessageMap[msg.chatId] = msg;
			}
		});
		return (
			chatRooms
				// A private chat with nothing in it is not a conversation yet.
				.filter(
					(room) => room.type !== "private" || !!latestMessageMap[room.id],
				)
				.map((room) => ({
					room,
					latestMessage: latestMessageMap[room.id] ?? null,
				}))
				.sort((a, b) => {
					const timeA = a.latestMessage
						? toDate(a.latestMessage.createdAt).getTime()
						: 0;
					const timeB = b.latestMessage
						? toDate(b.latestMessage.createdAt).getTime()
						: 0;
					return timeB - timeA;
				})
		);
	}, [chatRooms, messages]);

	const query = searchQuery.trim().toLowerCase();
	const shown = conversations.filter(({ room }) => {
		if (activeTab !== "all" && room.type !== activeTab) return false;
		// Keeps the matches. It used to drop them and keep everything else.
		if (query && !(room.name ?? "").toLowerCase().includes(query)) return false;
		return true;
	});

	const count = (tab: TabType) =>
		tab === "all"
			? conversations.length
			: conversations.filter((c) => c.room.type === tab).length;
	const chips: { value: TabType; title: string }[] = [
		{ value: "all", title: t("screens.chat.all") },
		{ value: "private", title: t("screens.chat.private") },
		{ value: "group", title: t("screens.chat.group") },
	];

	if (!auth) return <LoginPromptScreen />;

	const header = (
		<View surface="transparent" style={styles.headerBlock}>
			{/* Search: matches the conversation's name */}
			<View
				surface="transparent"
				style={[
					styles.search,
					{ borderColor: colors.border, backgroundColor: isDark ? colors.surface : "#ffffff" },
				]}
			>
				<Search size={16} color={colors.textMuted} />
				<TextInput
					style={[styles.searchInput, { fontFamily: FONT.regular }]}
					placeholder={t("screens.chat.searchPlaceholder")}
					value={searchQuery}
					onChangeText={setSearchQuery}
					placeholderTextColor={colors.textMuted}
				/>
				{!!searchQuery && (
					<TouchableOpacity
						onPress={() => setSearchQuery("")}
						hitSlop={8}
						accessibilityRole="button"
					>
						<X size={16} color={colors.textMuted} />
					</TouchableOpacity>
				)}
			</View>

			{/* Filters: scroll sideways rather than cut off */}
			<ScrollView
				horizontal
				showsHorizontalScrollIndicator={false}
				contentContainerStyle={styles.chips}
				style={styles.chipsScroll}
			>
				{chips.map((chip) => {
					const active = activeTab === chip.value;
					const n = count(chip.value);
					return (
						<TouchableOpacity
							key={chip.value}
							onPress={() => setActiveTab(chip.value)}
							activeOpacity={0.7}
							accessibilityRole="button"
							accessibilityState={{ selected: active }}
							style={[
								styles.chip,
								active
									? { backgroundColor: colors.text, borderColor: colors.text }
									: { borderColor: colors.border },
							]}
						>
							<Text
								style={[
									styles.chipText,
									{ color: active ? colors.background : colors.text },
								]}
							>
								{chip.title}
							</Text>
							{n > 0 && (
								<Text
									style={[
										styles.chipCount,
										{ color: active ? colors.background : colors.textMuted },
									]}
								>
									{n}
								</Text>
							)}
						</TouchableOpacity>
					);
				})}
			</ScrollView>
		</View>
	);

	const empty = (
		<View surface="transparent" style={styles.empty}>
			<View
				surface="transparent"
				style={[styles.emptyIcon, { backgroundColor: colors.primarySubtle }]}
			>
				<MessageCircle size={22} color={colors.primary} />
			</View>
			<Text variant="muted" style={styles.emptyText}>
				{query ? t("screens.chat.noResults") : t("screens.chat.empty")}
			</Text>
		</View>
	);

	const listPane = (
		<View
			surface="background"
			style={isWideWeb ? styles.listPane : styles.container}
		>
			{/* Title and the two ways to start a conversation. No stack header on
          this tab, so the block clears the status bar itself. */}
			<View
				surface="transparent"
				style={[styles.titleRow, { paddingTop: insets.top + 12 }]}
			>
				<Text style={[styles.title, { color: colors.text }]}>
					{t("drawer.chat")}
				</Text>
				{/* Find someone by username or email and start a chat. */}
				<TouchableOpacity
					style={[styles.iconButton, { borderColor: colors.border }]}
					onPress={() => router.push("/chat/find")}
					activeOpacity={0.7}
					accessibilityRole="button"
					accessibilityLabel={t("screens.chat.findUser.title")}
				>
					<UserPlus size={20} color={colors.textMuted} />
				</TouchableOpacity>
				<TouchableOpacity
					style={[styles.iconButton, { borderColor: colors.border }]}
					onPress={() => router.push("/chat/new")}
					activeOpacity={0.7}
					accessibilityRole="button"
					accessibilityLabel={t("screens.chat.groupChat")}
				>
					<SquarePen size={20} color={colors.textMuted} />
				</TouchableOpacity>
			</View>

			{isLoading ? (
				// The same 16px gutter as the loaded list: the header's chips undo it
				// with a negative margin, so without it they spill off the left edge
				// and the search box runs edge to edge — then jump once loaded.
				<View surface="transparent" style={styles.listContainer}>
					{header}
					<MascotLoading title={t("screens.mascotLoading.chat")} />
				</View>
			) : (
				<FlashList
					data={shown}
					keyExtractor={(item) => item.room.id}
					ListHeaderComponent={header}
					ListEmptyComponent={empty}
					renderItem={({ item, index }) => (
						<ChatRoomTile
							chat={item.room}
							lastMessage={item.latestMessage}
							showDivider={index > 0}
							selected={isWideWeb && item.room.id === selectedChatId}
							onPress={
								isWideWeb ? () => setSelectedChatId(item.room.id) : undefined
							}
						/>
					)}
					contentContainerStyle={{
						...styles.listContainer,
						paddingBottom: insets.bottom + 24,
					}}
					showsVerticalScrollIndicator={false}
					// Keeps the pull gesture reachable when the list is short or empty
					alwaysBounceVertical
					refreshControl={
						<RefreshControl
							refreshing={isRefreshing}
							onRefresh={handleRefresh}
							tintColor={colors.primary}
							colors={[colors.primary]}
						/>
					}
				/>
			)}
		</View>
	);

	if (!isWideWeb) return listPane;

	return (
		<View surface="background" style={styles.split}>
			<View
				surface="transparent"
				style={[styles.listPaneWrap, { borderRightColor: colors.border }]}
			>
				{listPane}
			</View>
			<View surface="background" style={styles.detailPane}>
				{selectedChatId ? (
					<ChatRoomView key={selectedChatId} chatId={selectedChatId} embedded />
				) : (
					<View surface="transparent" style={styles.detailEmpty}>
						<View
							surface="transparent"
							style={[
								styles.emptyIcon,
								{ backgroundColor: colors.primarySubtle },
							]}
						>
							<MessageCircle size={22} color={colors.primary} />
						</View>
						<Text variant="muted" style={styles.emptyText}>
							{t("screens.chat.selectConversation")}
						</Text>
					</View>
				)}
			</View>
		</View>
	);
};

export default ChatView;

const makeStyles = (colors: ReturnType<typeof useTheme>["colors"]) =>
	StyleSheet.create({
		container: { flex: 1 },
		split: { flex: 1, flexDirection: "row" },
		listPaneWrap: { width: 380, borderRightWidth: 1 },
		listPane: { flex: 1 },
		detailPane: { flex: 1 },
		detailEmpty: {
			flex: 1,
			alignItems: "center",
			justifyContent: "center",
			gap: 16,
		},
		titleRow: {
			flexDirection: "row",
			alignItems: "center",
			gap: 8,
			paddingHorizontal: 16,
			paddingBottom: 12,
		},
		title: { flex: 1, fontSize: 24, fontWeight: "800", letterSpacing: -0.3 },
		iconButton: {
			width: 40,
			height: 40,
			borderRadius: 12,
			borderWidth: 1,
			alignItems: "center",
			justifyContent: "center",
		},
		headerBlock: { gap: 14, paddingBottom: 14 },
		search: {
			flexDirection: "row",
			alignItems: "center",
			gap: 8,
			height: 42,
			paddingHorizontal: 12,
			marginHorizontal: 16,
			borderRadius: 12,
			borderWidth: 1,
		},
		searchInput: {
			flex: 1,
			fontSize: 15,
			color: colors.text,
			paddingVertical: 0,
		},
		chipsScroll: { flexGrow: 0 },
		chips: { paddingHorizontal: 16, gap: 8 },
		chip: {
			flexDirection: "row",
			alignItems: "center",
			gap: 6,
			paddingHorizontal: 14,
			height: 34,
			borderRadius: 999,
			borderWidth: 1,
		},
		chipText: { fontSize: 13, fontWeight: "600" },
		chipCount: { fontSize: 12, fontWeight: "700" },
		listContainer: { flexGrow: 1 },
		empty: {
			paddingVertical: 48,
			paddingHorizontal: 16,
			alignItems: "center",
			gap: 16,
		},
		emptyIcon: {
			width: 48,
			height: 48,
			borderRadius: 24,
			alignItems: "center",
			justifyContent: "center",
		},
		emptyText: { textAlign: "center" },
	});
