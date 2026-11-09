import { router, useLocalSearchParams } from "expo-router";
import { ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import View from "@/components/ui/view";
import ChatInvitePanel from "@/features/chat/components/ChatInvitePanel";
import { useChatRoomStore } from "@/features/chat/stores/chat-room.store";
import { withRequireAuth } from "@/components/screens/RequireAuth";

/** `/chat/:chatId/settings/invite` — the group's invite link, for its owner and admins. */
function ChatInvitePage() {
	const { chatId } = useLocalSearchParams<{ chatId: string }>();
	const insets = useSafeAreaInsets();
	const chat = useChatRoomStore((state) => state.chats).find(
		(c) => c.id === chatId,
	);
	return (
		<View style={{ flex: 1 }}>
			<ScrollView
				contentContainerStyle={{
					paddingHorizontal: 16,
					paddingTop: insets.top + 8,
					paddingBottom: insets.bottom + 16,
				}}
			>
				<ChatInvitePanel
					chatId={chatId}
					chatName={chat?.name ?? null}
					onBack={() =>
						router.canGoBack()
							? router.back()
							: router.replace(`/chat/${chatId}/settings`)
					}
				/>
			</ScrollView>
		</View>
	);
}

export default withRequireAuth(ChatInvitePage);
