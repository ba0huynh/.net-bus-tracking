import { router, useLocalSearchParams } from "expo-router";
import { ScrollView } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import View from "@/components/ui/view";
import ChatSenderPicker from "@/features/chat/components/ChatSenderPicker";
import { withRequireAuth } from "@/components/screens/RequireAuth";

/** `/chat/:chatId/settings/senders` — choose who may send when only selected people can. */
function ChatSendersPage() {
	const { chatId } = useLocalSearchParams<{ chatId: string }>();
	const insets = useSafeAreaInsets();
	return (
		<View style={{ flex: 1 }}>
			<ScrollView
				contentContainerStyle={{
					paddingHorizontal: 16,
					paddingTop: insets.top + 8,
					paddingBottom: insets.bottom + 16,
				}}
			>
				<ChatSenderPicker
					chatId={chatId}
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

export default withRequireAuth(ChatSendersPage);
