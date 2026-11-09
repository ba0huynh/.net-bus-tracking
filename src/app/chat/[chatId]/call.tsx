import ChatCallView from "@/views/chat-call/chat-call-view";
import { withRequireAuth } from "@/components/screens/RequireAuth";

const ChatCallPage = () => {
	return <ChatCallView />;
};

export default withRequireAuth(ChatCallPage);
