import * as z from "zod";
import { parseData } from "@/common/functions/parseData";
import API_ROUTES from "@/constants/route";
import {
	ChatInviteLinkSchema,
	ChatInvitePreviewSchema,
	ChatMemberSchema,
	ChatMessageSchema,
	ChatRoomSchema,
	ChatSenderMemberSchema,
} from "@/features/chat/stores/chat.type";
import api from "@/utils/api";
import type ChatApiTypes from "./chat.api.type";

const CHAT_URL = API_ROUTES.chats;
async function getChatList({
	token,
	...params
}: ChatApiTypes["getChatList"]["payload"]) {
	return parseData(
		z.array(
			ChatRoomSchema.extend({
				lastMessage: ChatMessageSchema.nullable(),
			}),
		),
		await api.fetchJson(CHAT_URL.route, { method: "GET", token, params }),
	);
}
async function getChatMessages({
	token,
	chatId,
	...params
}: ChatApiTypes["getChatMessages"]["payload"]) {
	return parseData(
		z.array(ChatMessageSchema),
		await api.fetchJson(CHAT_URL.detail(chatId).messages, {
			method: "GET",
			params,
			token,
		}),
	);
}

async function getChat({ token, chatId }: ChatApiTypes["getChat"]["payload"]) {
	return parseData(
		ChatRoomSchema.extend({ messages: z.array(ChatMessageSchema) }),
		await api.fetchJson(CHAT_URL.detail(chatId).route, {
			method: "GET",
			token,
		}),
	);
}
async function createChatGroup({
	token,
	...body
}: ChatApiTypes["createChatGroup"]["payload"]) {
	return parseData(
		ChatRoomSchema,
		await api.fetchJson(CHAT_URL.route, { method: "POST", body, token }),
	);
}
async function getChatUsers({
	token,
	chatId,
}: ChatApiTypes["getChatUsers"]["payload"]) {
	return parseData(
		z.array(ChatMemberSchema),
		await api.fetchJson(CHAT_URL.detail(chatId).users, {
			method: "GET",
			token,
		}),
	);
}
/** Everyone in the chat, with roles. */
async function getChatMembers({
	token,
	chatId,
}: ChatApiTypes["getChatMembers"]["payload"]) {
	return parseData(
		z.array(ChatSenderMemberSchema),
		await api.fetchJson(CHAT_URL.detail(chatId).members, {
			method: "GET",
			token,
		}),
	);
}
/** Owner only. Throws when the server refuses, so the caller can put the switch back. */
async function setMemberRole({
	token,
	chatId,
	userId,
	role,
}: ChatApiTypes["setMemberRole"]["payload"]) {
	const res = await api.fetch(CHAT_URL.detail(chatId).user(userId), {
		method: "PATCH",
		token,
		body: { role },
		silentMessage: true,
	});
	if (!res.ok) throw new Error("role-update-failed");
}
/** The server turned an invite link down; `code` is its reason (invite_expired, invite_full, ...). */
export class ChatInviteError extends Error {
	constructor(
		public status: number,
		public code?: string,
	) {
		super(code ?? `invite request failed (${status})`);
		this.name = "ChatInviteError";
	}
}

/**
 * One call of the invite flow. The screens explain a refusal themselves
 * (expired, full, ...), so no toast, and the reason is kept on the error.
 */
async function inviteRequest(
	url: string,
	{
		method,
		token,
		body,
	}: { method: "GET" | "POST" | "DELETE"; token: string; body?: unknown },
) {
	const res = await api.fetch(url, {
		method,
		token,
		body,
		silentMessage: true,
	});
	if (!res.ok) {
		let code: string | undefined;
		try {
			code = (await res.json())?.error;
		} catch {
			code = undefined;
		}
		throw new ChatInviteError(res.status, code);
	}
	return res;
}

/** The group's active invite links, newest first. Owner and admins only. */
async function getInviteLinks({
	token,
	chatId,
}: ChatApiTypes["getInviteLinks"]["payload"]) {
	const res = await inviteRequest(CHAT_URL.detail(chatId).inviteLinks, {
		method: "GET",
		token,
	});
	return parseData(z.array(ChatInviteLinkSchema), await res.json());
}
async function createInviteLink({
	token,
	chatId,
	...body
}: ChatApiTypes["createInviteLink"]["payload"]) {
	const res = await inviteRequest(CHAT_URL.detail(chatId).inviteLinks, {
		method: "POST",
		token,
		body,
	});
	return parseData(ChatInviteLinkSchema, await res.json());
}
/** Switches every link of the group off. */
async function revokeInviteLinks({
	token,
	chatId,
}: ChatApiTypes["revokeInviteLinks"]["payload"]) {
	await inviteRequest(CHAT_URL.detail(chatId).inviteLinks, {
		method: "DELETE",
		token,
	});
}
async function getInvitePreview({
	token,
	code,
}: ChatApiTypes["getInvitePreview"]["payload"]) {
	const res = await inviteRequest(CHAT_URL.invite(code).route, {
		method: "GET",
		token,
	});
	return parseData(ChatInvitePreviewSchema, await res.json());
}
async function joinByInvite({
	token,
	code,
}: ChatApiTypes["joinByInvite"]["payload"]) {
	const res = await inviteRequest(CHAT_URL.invite(code).join, {
		method: "POST",
		token,
	});
	return parseData(z.object({ chatId: z.string() }), await res.json());
}
/** Thrown when the server says the call is already over (409 call_ended). */
export class CallEndedError extends Error {
	constructor() {
		super("CALL_ENDED");
		this.name = "CallEndedError";
	}
}

type CallCredentials = ChatApiTypes["startCall"]["response"];

/**
 * api.fetchJson does not check response.ok, so an error body would otherwise be
 * cast to credentials and joined as an Agora channel full of undefineds.
 *
 * Only `call_ended` means "too late"; anything else (403 not_a_chat_member, a
 * 500) is a plain failure and should not be reported to the user as a call the
 * other side hung up.
 */
function asCredentials(res: CallCredentials | { error?: string }) {
	if ("error" in res && res.error) {
		if (res.error === "call_ended") throw new CallEndedError();
		throw new Error(res.error);
	}
	return res as CallCredentials;
}

async function startCall({ chatId }: ChatApiTypes["startCall"]["payload"]) {
	return asCredentials(
		await api.fetchJson<CallCredentials | { error?: string }>(
			CHAT_URL.detail(chatId).call,
			{ method: "POST", requiresAuth: true },
		),
	);
}

async function acceptCall({ chatId }: ChatApiTypes["startCall"]["payload"]) {
	return asCredentials(
		await api.fetchJson<CallCredentials | { error?: string }>(
			CHAT_URL.detail(chatId).acceptCall,
			{ method: "POST", requiresAuth: true },
		),
	);
}

/** Hangs up / declines the call for this chat. */
async function endCall({
	chatId,
	reason,
	serverCallId,
	token,
}: ChatApiTypes["endCall"]["payload"]) {
	await api.fetch(CHAT_URL.detail(chatId).endCall, {
		method: "POST",
		body: { reason, serverCallId },
		token,
		requiresAuth: true,
	});
}

const ChatApi = {
	getChatList,
	getChatMessages,
	startCall,
	acceptCall,
	endCall,
	getChat,
	createChatGroup,
	getChatUsers,
	getChatMembers,
	setMemberRole,
	getInviteLinks,
	createInviteLink,
	revokeInviteLinks,
	getInvitePreview,
	joinByInvite,
} as const;
export default ChatApi;
