import ChatRoomView from "@/views/chat-room/chat-room-view";
import { withRequireAuth } from "@/components/screens/RequireAuth";

const ChatRoomPage = () => {
	return <ChatRoomView />;
};

export default withRequireAuth(ChatRoomPage);
