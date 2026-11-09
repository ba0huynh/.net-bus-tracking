/**
 * A report's discussion lives in the chat store beside the real chats, so the
 * chat room's own message list and input (images, videos, replies, paste) work
 * on it unchanged. It is kept under a conversation id of its own,
 * `report:<reportId>`; the server knows it only as the report.
 */
const REPORT_PREFIX = "report:";

export const reportConversationId = (reportId: string) =>
	REPORT_PREFIX + reportId;

/** The report a conversation id stands for, or null for a real chat. */
export function reportIdOf(conversationId: string | null | undefined) {
	return conversationId?.startsWith(REPORT_PREFIX)
		? conversationId.slice(REPORT_PREFIX.length)
		: null;
}

/** A message from the server, filed under its conversation: a report reply has no chatId of its own. */
export function toConversationMessage<
	T extends { chatId?: string | null; reportId?: string | null },
>(message: T): T {
	return message.reportId && !message.chatId
		? { ...message, chatId: reportConversationId(message.reportId) }
		: message;
}

/**
 * The report itself, shown as the first messages of its discussion: ids of
 * their own, so they are never taken for a reply — not as the paging cursor,
 * and not as something a reply can point at on the server.
 */
const ORIGIN_PREFIX = "report-origin:";
export const reportOriginId = (reportId: string, part: "media" | "text") =>
	`${ORIGIN_PREFIX}${reportId}:${part}`;
export const isReportOriginMessage = (messageId: string | null | undefined) =>
	!!messageId?.startsWith(ORIGIN_PREFIX);
