import { queryClient } from "@/features/query/query-client";
import type { NotificationType } from "./notification.type";

/**
 * Cache keys for the user's notifications. `all` is the prefix of the rest, so
 * invalidating it re-reads the list and the badge together.
 *
 * Apart from the hooks in `notification.query`, which need the session: the
 * push and socket handlers refresh notifications from outside React, and the
 * push handler is itself imported by the auth provider.
 */
export const notificationKeys = {
	all: ["notifications"] as const,
	list: ["notifications", "list"] as const,
	/** From the server, not counted locally — the list is capped, the count is not. */
	unreadCount: ["notifications", "unread-count"] as const,
	detail: (id: string) => ["notifications", "detail", id] as const,
};

/**
 * Something new may have arrived — a push, a top-up. Re-reads whatever is on
 * screen now and marks the rest to be read again when next shown.
 */
export function refreshNotifications() {
	return queryClient.invalidateQueries({ queryKey: notificationKeys.all });
}

/** Drops a row the server no longer has, so it does not linger unopenable. */
export function removeNotificationFromList(id: string) {
	queryClient.setQueryData<NotificationType[]>(notificationKeys.list, (list) =>
		list?.filter((n) => n.id !== id),
	);
}
