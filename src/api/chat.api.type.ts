type GetChatListPayload = {
	token: string;
};
type GetChatMessagesPayload = {
	token: string;
	chatId: string;
	lastMessage: number;
	limit: number;
};
type GetChatPayload = {
	token: string;
	chatId: string;
};
type CreateChatGroupPayload = {
	token: string;
	name: string;
	image: string | null;
	/** Who may send from the start; everyone when left out. */
	rightToSendMessages?: "member" | "admin";
};
type GetChatUsersPayload = {
	token: string;
	chatId: string;
};

type StartCall = {
	payload: {
		chatId: string;
	};
	response: {
		token: string;
		appId: string;
		uid: number;
		channelName: string;
		expiresAt: string;
	};
};

type ChatApiTypes = {
	getChatList: {
		payload: GetChatListPayload;
		limit?: number;
		loadedIds: string[];
	};
	getChatMessages: {
		payload: GetChatMessagesPayload;
	};
	getChat: {
		payload: GetChatPayload;
	};
	createChatGroup: {
		payload: CreateChatGroupPayload;
	};
	getChatUsers: {
		payload: GetChatUsersPayload;
	};
	getChatMembers: {
		payload: GetChatUsersPayload;
	};
	getInviteLinks: {
		payload: GetChatUsersPayload;
	};
	createInviteLink: {
		payload: {
			token: string;
			chatId: string;
			/** Left out: a week. Null: never expires. */
			expiresInDays?: number | null;
			maxUses?: number | null;
		};
	};
	revokeInviteLinks: {
		payload: GetChatUsersPayload;
	};
	getInvitePreview: {
		payload: { token: string; code: string };
	};
	joinByInvite: {
		payload: { token: string; code: string };
	};
	setMemberRole: {
		payload: {
			token: string;
			chatId: string;
			userId: string;
			role: "admin" | "member";
		};
	};
	startCall: StartCall;
	endCall: {
		payload: {
			chatId: string;
			/** Distinguishes declining a ringing call from hanging one up. */
			reason?: "ended" | "declined";
			/** The id the ring came in under — lets the server skip guessing. */
			serverCallId?: string;
			/**
			 * Explicit session token, for the killed-app hangup path: the auth store
			 * is not populated yet there, and `requiresAuth` with no token opens the
			 * auth modal and never resolves.
			 */
			token?: string;
		};
	};
};
export default ChatApiTypes;
