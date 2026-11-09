import z from "zod";
import { parseData } from "@/common/functions/parseData";
import API_ROUTES from "@/constants/route";
import api from "@/utils/api";
import { notificationSchema, unreadCountSchema } from "./notification.type";

const URL = API_ROUTES.notifications;

/** The endpoint's own ceiling; it 400s above it. */
export const NOTIFICATION_LIMIT_MAX = 200;

/**
 * Newest first, ordered by the server. There is no cursor or offset, so `limit`
 * is the only control and rows past it are unreachable.
 */
async function getList({
	token,
	limit = 50,
}: {
	token: string;
	limit?: number;
}) {
	return parseData(
		z.array(notificationSchema),
		await api.fetchJson(URL.route, {
			method: "GET",
			token,
			params: { limit: Math.min(limit, NOTIFICATION_LIMIT_MAX) },
		}),
	);
}

/**
 * One row. A `404` covers both "no such id" and "not yours" — deliberately, so
 * another account's id cannot be probed — so it is returned as `null` and the
 * caller drops the row.
 *
 * Reading does **not** mark it read.
 */
async function getOne({ token, id }: { token: string; id: string }) {
	// The 404 is plain text, not JSON — parsing it threw, and the screen waited
	// for ever instead of saying the notification is gone. Quiet, too: the
	// screen says so itself, without an error toast on top.
	const response = await api.fetch(URL.detail(id), {
		method: "GET",
		token,
		silentMessage: true,
	});
	if (response.status === 404) return null;
	const res: unknown = await response.json();
	if (!res || typeof res !== "object" || !("id" in res)) return null;
	return parseData(notificationSchema, res);
}

/** The badge number. Counted server-side, so it is not capped by the list. */
async function getUnreadCount({ token }: { token: string }) {
	const { count } = parseData(
		unreadCountSchema,
		await api.fetchJson(URL.unreadCount, { method: "GET", token }),
	);
	return count;
}

/**
 * Marks one row read. The response is the literal text `"done"` — not JSON, so
 * it is never parsed.
 *
 * `api.fetch`, not `fetchJson`, for that reason. It answers 200 whether or not
 * anything changed, which is what makes the optimistic flip safe.
 */
async function markRead({ token, id }: { token: string; id: string }) {
	await api.fetch(URL.read(id), { method: "GET", token });
}

/**
 * Marks **everything** read. A separate function rather than an optional `id`:
 * dropping the param is exactly what turns the single-row call into this one,
 * so the two are never one undefined value apart.
 */
async function markAllRead({ token }: { token: string }) {
	await api.fetch(URL.readAll, { method: "GET", token });
}

const NotificationApi = {
	getList,
	getOne,
	getUnreadCount,
	markRead,
	markAllRead,
} as const;
export default NotificationApi;
