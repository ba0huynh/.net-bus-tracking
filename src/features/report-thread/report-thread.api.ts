import * as z from "zod";
import { parseData } from "@/common/functions/parseData";
import API_ROUTES from "@/constants/route";
import { ChatMessageSchema } from "@/features/chat/stores/chat.type";
import api from "@/utils/api";

/**
 * The conversation under one shift report, between the worker who wrote it and
 * the job's owner. Messages are chat messages tied to the report, not to a chat.
 */
const reportMessagesUrl = (reportId: string) =>
	`${API_ROUTES.chats.route}/reports/${encodeURIComponent(reportId)}/messages`;

/**
 * Newest first, `limit` at a time; `lastMessage` is the oldest shown, in ms —
 * the server reads it as a number, the same as for chats.
 */
async function getMessages({
	token,
	reportId,
	limit,
	lastMessage,
}: {
	token: string;
	reportId: string;
	limit?: number;
	lastMessage?: number;
}) {
	return parseData(
		z.array(ChatMessageSchema),
		await api.fetchJson(reportMessagesUrl(reportId), {
			method: "GET",
			token,
			params: {
				...(limit ? { limit } : {}),
				...(lastMessage ? { lastMessage } : {}),
			},
		}),
	);
}

async function postMessage({
	token,
	reportId,
	id,
	body,
}: {
	token: string;
	reportId: string;
	id: string;
	body: string;
}) {
	return ChatMessageSchema.parse(
		await api.fetchJson(reportMessagesUrl(reportId), {
			method: "POST",
			token,
			body: { id, body, type: "text" },
		}),
	);
}

const ReportThreadApi = { getMessages, postMessage } as const;
export default ReportThreadApi;
