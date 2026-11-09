import type { ImagePickerAsset } from "expo-image-picker";
import type { RefObject } from "react";
import type { FlatList } from "react-native";
import Toast from "react-native-toast-message";
import { create } from "zustand";
import env from "@/../env";
import ChatApi from "@/api/chat.api";
import type ChatApiTypes from "@/api/chat.api.type";
import generateRandomId from "@/common/functions/generateRandomId";
import { isVideoAsset } from "@/common/functions/keep-media";
import { mergeArrays } from "@/common/functions/mergeArray";
import type { Auth } from "@/features/auth/auth.type";
import {
	isReportOriginMessage,
	reportIdOf,
} from "@/features/chat/conversation-id";
import { setMediaSize } from "@/features/chat/media-size-cache";
import ReportThreadApi from "@/features/report-thread/report-thread.api";
import { useReportThreadCounts } from "@/features/report-thread/report-thread.store";
import i18n from "@/i18n";
import { toDate } from "@/services/date.service";
import FileService from "@/services/File";
import api from "@/utils/api";
import {
	ChatMessageSchema,
	type ChatMessageType,
	ChatRoomSchema,
	type ChatRoomType,
} from "./chat.type";

// ==========================================
// 1. TYPES & INTERFACES
// ==========================================

type ChatMessageStoreType = {
	messages: ChatMessageType[];
	// catchup: (token: string) => Promise<void>;
	reset: () => void;
	chatFullyLoaded: string[];
	replyingMessage: Record<string, ChatMessageType | null>;
	setReplyingMessage: (chatId: string, message: ChatMessageType | null) => void;
	get: (token: string, chatId: string) => Promise<void>;
	post: (
		auth: Auth,
		args: {
			chatId: string;
			body: string | ImagePickerAsset;
			ref?: RefObject<FlatList<ChatMessageType> | null>;
			replyTo?: ChatMessageType | null;
		},
	) => Promise<void>;
};

type ChatRoomStoreType = {
	chats: ChatRoomType[];
	wasLoaded: boolean;
	/** True while the chat list request is in flight. */
	isLoading: boolean;
	/** `reset` refetches a list already loaded — used by pull to refresh. */
	get: (token: string, reset?: boolean) => Promise<void>;
	reset: () => void;
	patch: (arg: {
		token: string;
		chatId: string;
		patch: { name?: string; image?: ImagePickerAsset | null };
	}) => Promise<void>;
	/**
	 * The caller's own choice: a push for this chat's new messages, or none.
	 * Answers whether it was saved, for a switch that has to go back if not.
	 */
	setNotifications: (arg: {
		token: string;
		chatId: string;
		enabled: boolean;
	}) => Promise<boolean>;
	/** The owner's choice: everyone may send, or only selected people (the owner and admins). */
	setSendMode: (arg: {
		token: string;
		chatId: string;
		mode: "member" | "admin";
	}) => Promise<void>;
	getPrivate: (arg: { token: string; userId: string }) => Promise<ChatRoomType>;
	getByChatId: (token: string, chatId: string) => Promise<ChatRoomType | null>;
	post: (
		arg: Omit<ChatApiTypes["createChatGroup"]["payload"], "image"> & {
			image: ImagePickerAsset | null;
		},
	) => Promise<string>;
	delete: (arg: { token: string; chatId: string }) => Promise<void>;
};

// ==========================================
// 2. CHAT MESSAGE STORE
// ==========================================

/** Conversations with a page load in flight. */
const loadingChats = new Set<string>();

export const useChatMessageStore = create<ChatMessageStoreType>((set, get) => ({
	messages: [],
	chatFullyLoaded: [],
	replyingMessage: {},
	setReplyingMessage: (chatId, message) => {
		set((state) => ({
			replyingMessage: {
				...state.replyingMessage,
				[chatId]: message,
			},
		}));
	},
	reset() {
		set({ messages: [], chatFullyLoaded: [], replyingMessage: {} });
	},
	// catchup: async (token) => {
	//   const chats = useChatRoomStore.getState().chats;
	//   const body = chats.map((c) => {
	//     const chatMessages = get().messages.filter((m) => m.chatId === c.id);
	//     let lastestMessage: number;
	//     if (chatMessages.length === 0) {
	//       lastestMessage = dayjs().subtract(1, "hour").millisecond();
	//     } else {
	//       lastestMessage = Math.max(
	//         ...chatMessages.map((m) => toDate(m.createdAt).getTime()),
	//       );
	//     }
	//     return { chatId: c.id, lastestMessage };
	//   });
	//   const messas = z.array(MessageSchema).parse(
	//     await api.fetchJson(`${env.API_URL}/chats/catchup`, {
	//       token,
	//       body,
	//       method: "POST",
	//     }),
	//   );
	//   set((state) => ({
	//     messages: [...new Set(state.messages.concat(messas))],
	//   }));
	// },
	get: async (token, chatId) => {
		const limit = 20;
		if (get().chatFullyLoaded.includes(chatId)) return;
		// One load per conversation at a time: opening a room and the list asking
		// for older messages could start two at once from the same cursor, and the
		// same page landed twice.
		if (loadingChats.has(chatId)) return;
		loadingChats.add(chatId);
		try {
			// The report's own messages are dated when it was sent, before every
			// reply: as the cursor they would stop paging before it began.
			const chatMessages = get().messages.filter(
				(m) => m.chatId === chatId && !isReportOriginMessage(m.id),
			);
			const lastMessage =
				chatMessages.length === 0
					? new Date().getTime()
					: Math.min(...chatMessages.map((m) => toDate(m.createdAt).getTime()));
			// A report's discussion has its own endpoint; its messages are filed
			// under the conversation id so the room finds them like any chat's.
			const reportId = reportIdOf(chatId);
			const res = reportId
				? (
						await ReportThreadApi.getMessages({
							token,
							reportId,
							limit,
							lastMessage,
						})
					).map((m) => ({ ...m, chatId }))
				: await ChatApi.getChatMessages({
						token,
						chatId,
						limit,
						lastMessage,
					});

			set((state) => {
				// By id: a message can already be here (a socket delivery, a page that
				// overlapped), and the same id twice breaks the list's keys.
				const fetched = new Map(res.map((m) => [m.id, m]));
				const kept = state.messages.filter((m) => !fetched.has(m.id));
				return {
					messages: [...kept, ...fetched.values()],
					chatFullyLoaded:
						res.length < limit && !state.chatFullyLoaded.includes(chatId)
							? [...state.chatFullyLoaded, chatId]
							: state.chatFullyLoaded,
				};
			});
		} finally {
			loadingChats.delete(chatId);
		}
	},
	post: async (auth, { chatId, body, ref, replyTo }) => {
		const id = generateRandomId();

		// A picked file is a video or an image; the picker says which.
		const isVideo = typeof body !== "string" && isVideoAsset(body);
		const reportId = reportIdOf(chatId);
		// Under chats/ for a report too, so the message clean-up finds the file.
		const folder = reportId ? `chats/report-${reportId}` : `chats/${chatId}`;
		const key = isVideo ? `${folder}/videos/${id}` : `${folder}/images/${id}`;
		// Keeps the "N replies" row under the report in step.
		if (reportId) useReportThreadCounts.getState().noteNew(reportId, id);
		// Its size is known now; the bubble is drawn at the right shape at once.
		if (typeof body !== "string") setMediaSize(body.uri, body);
		const initMessage: ChatMessageType = {
			body: typeof body === "string" ? body : body.uri,
			chatId: chatId,
			isSent: false,
			createdAt: new Date().toISOString(),
			type: typeof body === "string" ? "text" : isVideo ? "video" : "image",
			id,
			sender: {
				id: auth.user.id,
				image: auth.user.image || "",
				name: auth.user.name,
			},
			replyToId: replyTo?.id ?? null,
			replyTo: replyTo
				? {
						id: replyTo.id,
						body: replyTo.body,
						type: replyTo.type,
						sender: {
							id: replyTo.sender.id,
							name: replyTo.sender.name,
						},
					}
				: null,
		};
		set((state) => ({
			messages: state.messages.concat(initMessage),
		}));
		if (typeof body !== "string") {
			const uploaded = await (isVideo
				? FileService.uploadVideo({
						key,
						videoUri: body.uri,
						mimeType: body.mimeType,
						token: auth.session.token,
					})
				: FileService.uploadImage({
						key,
						image: body,
						token: auth.session.token,
					})
			).catch(() => ({ ok: false }));
			// Sending anyway would post a message pointing at a file that is not
			// in storage. Take the pending bubble back out and say so instead.
			if (!uploaded.ok) {
				set((state) => ({
					messages: state.messages.filter((m) => m.id !== id),
				}));
				Toast.show({
					type: "error",
					text1: i18n.t("comp:fieldUpload.uploadFailed"),
				});
				return;
			}
		}
		try {
			ref?.current?.scrollToIndex({ animated: true, index: 0 });
		} catch {}
		const url = reportId
			? `${env.API_URL}/chats/reports/${encodeURIComponent(reportId)}/messages`
			: `${env.API_URL}/chats/${chatId}/messages`;
		const parsed = ChatMessageSchema.parse(
			await api.fetchJson(url, {
				method: "POST",
				body: {
					body: typeof body === "string" ? body : key,
					id,
					type: initMessage.type,
					// A reply to the report itself is shown quoted here, but the server
					// has no message by that id to point at.
					replyToId:
						replyTo && !isReportOriginMessage(replyTo.id)
							? replyTo.id
							: undefined,
				},
				token: auth.session.token,
			}),
		);
		const message = { ...parsed, chatId };
		// The stored copy is the same file: same size under its new address.
		if (typeof body !== "string") setMediaSize(message.body, body);
		set((state) => ({
			messages: state.messages.map((m) => (m.id === message.id ? message : m)),
		}));
	},
}));

// ==========================================
// 3. CHAT ROOM STORE
// ==========================================

export const useChatRoomStore = create<ChatRoomStoreType>((set, get) => ({
	chats: [],
	wasLoaded: false,
	isLoading: false,
	reset() {
		set({ chats: [], wasLoaded: false, isLoading: false });
	},
	getByChatId: async (token, chatId) => {
		const res = await ChatApi.getChat({ token, chatId });
		set((prev) => ({ chats: prev.chats.concat(res) }));
		return res;
	},
	patch: async ({ token, chatId, patch: body }) => {
		const { image } = body;
		const imageKey = image ? `chats/${chatId}/avatar` : null;
		const imageUrl =
			imageKey && image
				? `${imageKey}?v=${new Date().getTime()}`
				: image === undefined
					? undefined
					: null;
		if (imageKey && image) {
			FileService.uploadImage({
				key: imageKey,
				image,
				token,
			});
		}
		await api.fetchJson(`${env.API_URL}/chats/${chatId}`, {
			method: "PATCH",
			token,
			body: { ...body, image: imageUrl },
		});
		set((state) => ({
			chats: state.chats.map((c) =>
				c.id === chatId
					? {
							...c,
							...body,
							image: image === undefined ? c.image : image?.uri || null,
						}
					: c,
			),
		}));
	},
	setNotifications: async ({ token, chatId, enabled }) => {
		const res = await api.fetch(
			`${env.API_URL}/chats/${chatId}/notifications`,
			{
				method: "PATCH",
				token,
				body: { enabled },
			},
		);
		if (!res.ok) return false;
		set((state) => ({
			chats: state.chats.map((c) =>
				c.id === chatId ? { ...c, notificationsEnabled: enabled } : c,
			),
		}));
		return true;
	},
	setSendMode: async ({ token, chatId, mode }) => {
		const res = await api.fetch(`${env.API_URL}/chats/${chatId}`, {
			method: "PATCH",
			token,
			body: { rightToSendMessages: mode },
		});
		if (!res.ok) return;
		set((state) => ({
			chats: state.chats.map((c) =>
				c.id === chatId
					? {
							...c,
							rightToSendMessages: mode,
							onlyOwnerCanSend: mode === "admin",
						}
					: c,
			),
		}));
	},
	delete: async ({ token, chatId }) => {
		await api.fetch(`${env.API_URL}/chats/${chatId}`, {
			method: "DELETE",
			token,
		});
		set((state) => ({
			chats: state.chats.filter((c) => c.id !== chatId),
		}));
	},
	get: async (token, reset = false) => {
		// wasLoaded marks a finished load; isLoading keeps concurrent callers out
		// while a request is in flight, so a failed load can still be retried.
		if ((get().wasLoaded && !reset) || get().isLoading) return;
		set({ isLoading: true });

		try {
			const res = await ChatApi.getChatList({ token });
			const messages: ChatMessageType[] = res
				.map((chat) => (chat.lastMessage ? chat.lastMessage : null))
				.filter((v): v is NonNullable<typeof v> => !!v);

			useChatMessageStore.setState((state) => ({
				messages: mergeArrays(state.messages, messages),
			}));
			set({ chats: res, wasLoaded: true });
		} finally {
			set({ isLoading: false });
		}
	},
	getPrivate: async ({ token, userId }) => {
		const exist = get().chats.find(
			(chat) => chat.type === "private" && chat.otherUserId === userId,
		);
		if (exist) return exist;
		const raw = await api.fetchJson(`${env.API_URL}/chats/users/${userId}`, {
			method: "GET",
			token,
		});
		const res = ChatRoomSchema.parse(raw);

		set({ chats: get().chats.concat(res) });
		return res;
	},
	post: async ({ token, image, name }) => {
		const chatId = `${new Date().getTime()}-${Math.random().toString(36)}`;
		const imageKey = image ? `chats/${chatId}/avatar` : null;
		const imageUrl = imageKey ? `${imageKey}?v=${new Date().getTime()}` : null;

		const [chat] = await Promise.all([
			ChatApi.createChatGroup({ token, name, image: imageUrl }),
			imageKey && image
				? FileService.uploadImage({
						key: imageKey,
						image,
						token,
					})
				: undefined,
		]);
		set((state) => ({
			chats: state.chats.concat(chat),
		}));
		// The server's id, not the local one above: that only exists to name the
		// avatar's storage path before the chat is created, and navigating to it
		// would open nothing.
		return chat.id;
	},
}));
