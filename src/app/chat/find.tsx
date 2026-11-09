import { Stack } from "expo-router";
import useDefaultScreenOptions from "@/hooks/useDefaultScreenOptions";
import ChatFindUserView from "@/views/chat-find-user/chat-find-user-view";
import { withRequireAuth } from "@/components/screens/RequireAuth";

function ChatFindUserPage() {
	return (
		<>
			<Stack.Screen options={useDefaultScreenOptions()} />
			<ChatFindUserView />
		</>
	);
}

export default withRequireAuth(ChatFindUserPage);
