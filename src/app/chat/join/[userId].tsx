import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { StyleSheet, TextInput, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { shadow } from "@/common/styles/shadow";
import LoadingScreen from "@/components/screens/Loading";
import { Text } from "@/components/ui/font-text";
import Image from "@/components/ui/image";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { useChatRoomStore } from "@/features/chat/stores/chat-room.store";
import { findCachedProfile } from "@/features/profile/profile.keys";
import { withRequireAuth } from "@/components/screens/RequireAuth";

const ChatRoom = () => {
	const { userId } = useLocalSearchParams<{ userId: string }>();
	const { auth } = useAuth().state;
	useEffect(() => {
		(async () => {
			if (!auth) return;
			try {
				const res = await useChatRoomStore
					.getState()
					.getPrivate({ token: auth.session.token, userId });
				router.replace(`/chat/${res.id}`);
			} catch {
				// The server refused — a block, or messages turned off — and its reason
				// is already on screen as a toast. Leave rather than spin forever.
				if (router.canGoBack()) router.back();
				else router.replace("/");
			}
		})();
	}, [auth, userId]);

	// Whatever profile is already in hand: this screen only shows a name while
	// the chat is found, and is not a reason to read a profile.
	const user = findCachedProfile(userId);
	const safeAreaInsets = useSafeAreaInsets();
	const [messageText, setMessageText] = useState("");
	if (!user) return null;
	return (
		<View style={styles.container}>
			<View style={{ paddingBottom: safeAreaInsets.bottom, flex: 1 }}>
				{/* Chat Header */}
				<View style={{ ...styles.chatHeader, paddingTop: safeAreaInsets.top }}>
					<Image source={user.image} style={styles.chatAvatar} />
					<View style={styles.chatHeaderInfo}>
						<Text style={styles.chatHeaderName}>{user.name}</Text>
					</View>
				</View>

				{/* Messages List */}
				<LoadingScreen />

				{/* Input Area */}
				<View style={styles.inputContainer}>
					<TextInput
						value={messageText}
						onChangeText={(text) => setMessageText(text)}
						style={styles.messageInput}
						placeholder="Nhập tin nhắn..."
						placeholderTextColor="#999"
					/>
					<TouchableOpacity onPressIn={() => {}} style={styles.sendButton}>
						<Text style={styles.sendButtonText}>Gửi</Text>
					</TouchableOpacity>
				</View>
			</View>
		</View>
	);
};

export default withRequireAuth(ChatRoom);

const styles = StyleSheet.create({
	container: {
		flex: 1,
		backgroundColor: "#f5f5f5",
	},
	messageBody: {
		fontSize: 14,
		color: "#333",
		marginBottom: 4,
	},
	messagesContainer: {
		padding: 16,
	},
	chatHeader: {
		flexDirection: "row",
		alignItems: "center",
		backgroundColor: "#fff",
		paddingHorizontal: 16,
		paddingVertical: 12,
		borderBottomWidth: 1,
		borderBottomColor: "#e0e0e0",
	},
	backButton: {
		marginRight: 12,
		padding: 4,
	},
	backButtonText: {
		fontSize: 24,
		color: "#333",
	},
	chatAvatar: {
		width: 40,
		height: 40,
		borderRadius: 20,
		marginRight: 12,
	},
	chatHeaderInfo: {
		flex: 1,
	},
	chatHeaderName: {
		fontSize: 16,
		fontWeight: "600",
		color: "#333",
	},
	chatHeaderStatus: {
		fontSize: 12,
		color: "#666",
		marginTop: 2,
	},
	messageTime: {
		fontSize: 10,
		color: "#999",
	},
	inputContainer: {
		flexDirection: "row",
		backgroundColor: "#fff",
		paddingHorizontal: 16,
		paddingVertical: 12,
		borderTopWidth: 1,
		borderTopColor: "#e0e0e0",
		alignItems: "center",
	},
	messageInput: {
		flex: 1,
		backgroundColor: "#f0f0f0",
		borderRadius: 20,
		paddingHorizontal: 16,
		paddingVertical: 10,
		fontSize: 16,
		color: "#333",
		marginRight: 12,
	},
	messageSenderAvatar: {
		width: 32,
		height: 32,
		borderRadius: 16,
		marginRight: 8,
	},
	messageBubble: {
		backgroundColor: "#fff",
		borderRadius: 12,
		padding: 12,
		maxWidth: "75%",
		...shadow({
			color: "#000",
			offsetX: 0,
			offsetY: 1,
			opacity: 0.1,
			blur: 2,
			elevation: 2,
		}),
	},
	messageSenderName: {
		fontSize: 12,
		fontWeight: "600",
		color: "#FFC107",
		marginBottom: 4,
	},
	messageBubbleContainer: {
		flexDirection: "row",
		marginBottom: 16,
		alignItems: "flex-start",
	},
	sendButton: {
		backgroundColor: "#FFC107",
		borderRadius: 20,
		paddingHorizontal: 20,
		paddingVertical: 10,
	},
	chatRoomContainer: {
		flex: 1,
		backgroundColor: "#f5f5f5",
	},
	sendButtonText: {
		color: "#fff",
		fontSize: 16,
		fontWeight: "600",
	},
});
