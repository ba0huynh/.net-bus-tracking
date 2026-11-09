import ChatSettingsView from "@/views/chat-settings/chat-settings-view";
import { withRequireAuth } from "@/components/screens/RequireAuth";

/** `/chat/:chatId/settings` — a chat's settings. */
function ChatSettingsPage() {
	return <ChatSettingsView />;
}

export default withRequireAuth(ChatSettingsPage);
