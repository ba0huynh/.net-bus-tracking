import { router } from "expo-router";
import { useState } from "react";
import { refreshNotifications } from "@/features/notification/notification.keys";
import {
	useMarkAllNotificationsRead,
	useMarkNotificationRead,
	useNotificationList,
	useUnreadNotificationCount,
} from "@/features/notification/notification.query";
import type { NotificationType } from "@/features/notification/notification.type";
import { notificationHref } from "@/features/notification/notification-screen";
import useRefetchOnFocus from "@/features/query/refetch-on-focus.hook";

export default function useNotificationListView() {
	const list = useNotificationList();
	const unreadCount = useUnreadNotificationCount();
	const markRead = useMarkNotificationRead();
	const markAll = useMarkAllNotificationsRead();
	const [isRefreshing, setIsRefreshing] = useState(false);

	// On every visit: a push can arrive while the app is open, and the badge
	// this screen came from is the reason the user is here.
	useRefetchOnFocus(refreshNotifications);

	async function handleRefresh() {
		if (isRefreshing) return;
		setIsRefreshing(true);
		try {
			await refreshNotifications();
		} finally {
			setIsRefreshing(false);
		}
	}

	/**
	 * Marks read — optimistic, never awaited — then goes where the row points.
	 *
	 * A row whose `data.screen` resolves opens that screen directly: it is the
	 * thing the notification is about, and a detail page that repeats the same
	 * two lines would just be a step in the way. Rows without one (every row
	 * written before `data` existed) fall back to the detail page.
	 */
	function open(notification: NotificationType) {
		if (!notification.is_read) markRead.mutate(notification.id);
		const href = notificationHref(notification);
		// The resolver already narrowed this to one of four known shapes, but
		// they are built as strings so the typed router cannot see that.
		router.push((href ?? `/notifications/${notification.id}`) as never);
	}

	function markAllRead() {
		if (unreadCount === 0 && (list.data ?? []).every((n) => n.is_read)) return;
		markAll.mutate();
	}

	return {
		notifications: list.data ?? [],
		unreadCount,
		isLoading: list.isLoading,
		hasFailed: list.isError,
		isRefreshing,
		handleRefresh,
		open,
		markAllRead,
		isMarkingAllRead: markAll.isPending,
		// The badge count, or any unread row in hand when the count lags.
		hasUnread: unreadCount > 0 || (list.data ?? []).some((n) => !n.is_read),
	};
}
