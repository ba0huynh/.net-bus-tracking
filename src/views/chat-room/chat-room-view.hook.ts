import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { useAuth } from "@/features/auth/hooks/auth.context";
import requestMicrophonePermission from "@/features/call/call.permission";
import {
	useChatMessageStore,
	useChatRoomStore,
} from "@/features/chat/stores/chat-room.store";
import { useChatUserStore } from "@/features/chat/stores/chat-user.store";

/** `chatIdOverride` is for the split web layout, where the room is picked in state rather than the URL. */
export default function useChatRoomView(chatIdOverride?: string) {
	const params = useLocalSearchParams<{ chatId: string }>();
	const chatId = chatIdOverride ?? params.chatId;
	const {
		state: { isLoading: isLoadingAuth },
		token,
	} = useAuth();
	const [showMicrophoneDenied, setShowMicrophoneDenied] = useState(false);

	const chatRoom = useChatRoomStore((state) => state.chats).find(
		(c) => c.id === chatId,
	);
	const isGroup = chatRoom?.type === "group";
	const isSupport = chatRoom?.type === "support";
	const isLoading = isLoadingAuth || !chatRoom;

	useEffect(() => {
		if (!token) return;
		useChatUserStore.getState().get(token, chatId);
		useChatMessageStore.getState().get(token, chatId);
	}, [chatId, token]);

	// The room may not be in the store yet (deep link, notification tap).
	// Fetch it once, and leave the screen if it turns out not to exist.
	useEffect(() => {
		if (chatRoom || !token) return;
		useChatRoomStore
			.getState()
			.getByChatId(token, chatId)
			.then((res) => {
				if (res) return;
				if (router.canGoBack()) router.back();
				else router.replace("/chat");
			});
	}, [chatRoom, token, chatId]);

	function handleBack() {
		if (router.canGoBack()) {
			router.back();
		} else if (
			typeof window !== "undefined" &&
			window.location.pathname.startsWith("/employer")
		) {
			router.replace("/employer/chat");
		} else {
			router.replace("/chat");
		}
	}

	/**
	 * Settle the microphone before opening the call screen — a denied permission
	 * should not leave the user on a dead call screen, and should not start a
	 * call server-side either.
	 */
	async function handleStartCall() {
		let granted = true;
		try {
			granted = await requestMicrophonePermission();
		} catch {
			// Never let the pre-flight check be the reason a call cannot start.
		}
		if (!granted) {
			setShowMicrophoneDenied(true);
			return;
		}
		router.push(`/chat/${chatId}/call`);
	}

	return {
		chatId,
		chatRoom,
		isGroup,
		isSupport,
		isLoading,
		showMicrophoneDenied,
		setShowMicrophoneDenied,
		handleStartCall,
		handleBack,
	};
}
