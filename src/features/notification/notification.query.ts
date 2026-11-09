import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/hooks/auth.context";
import NotificationApi from "./notification.api";
import { notificationKeys } from "./notification.keys";
import type { NotificationType } from "./notification.type";

/** Enough for any realistic session; the endpoint caps at 200 and has no cursor. */
const LIST_SIZE = 50;

/** The newest notifications, newest first. */
export function useNotificationList() {
	const { token } = useAuth();
	return useQuery({
		queryKey: notificationKeys.list,
		queryFn: () => NotificationApi.getList({ token: token!, limit: LIST_SIZE }),
		enabled: !!token,
	});
}

/** The badge number; 0 until it is known, and when signed out. */
export function useUnreadNotificationCount() {
	const { token } = useAuth();
	const { data } = useQuery({
		queryKey: notificationKeys.unreadCount,
		queryFn: () => NotificationApi.getUnreadCount({ token: token! }),
		enabled: !!token,
	});
	return data ?? 0;
}

/**
 * One notification; `null` once the server says it is gone or not theirs.
 *
 * Starts from the row in the list when there is one — this screen is usually
 * reached from the list — and only asks the server for the cold case: a deep
 * link, or a push opening one that was never listed.
 */
export function useNotification(id: string) {
	const { token } = useAuth();
	const client = useQueryClient();
	return useQuery({
		queryKey: notificationKeys.detail(id),
		queryFn: () => NotificationApi.getOne({ token: token!, id }),
		enabled: !!token,
		initialData: () =>
			client
				.getQueryData<NotificationType[]>(notificationKeys.list)
				?.find((n) => n.id === id),
		// As fresh as the list it came from, not as fresh as "now".
		initialDataUpdatedAt: () =>
			client.getQueryState(notificationKeys.list)?.dataUpdatedAt,
	});
}

/**
 * Marks one notification read.
 *
 * Optimistic and never rolled back: the endpoint answers 200 whether or not
 * anything changed, so the local flip is never wrong in a way the response
 * would have caught — and reverting under the user's finger is worse than a
 * row that reads early. A pull-to-refresh re-reads the truth.
 */
export function useMarkNotificationRead() {
	const { token } = useAuth();
	const client = useQueryClient();
	return useMutation({
		mutationFn: (id: string) => NotificationApi.markRead({ token: token!, id }),
		onMutate: async (id) => {
			const list = client.getQueryData<NotificationType[]>(
				notificationKeys.list,
			);
			const target = list?.find((n) => n.id === id);
			if (!target || target.is_read) return;
			// An answer already on its way would put the unread row back.
			await client.cancelQueries({ queryKey: notificationKeys.all });
			client.setQueryData<NotificationType[]>(notificationKeys.list, (rows) =>
				rows?.map((n) => (n.id === id ? { ...n, is_read: true } : n)),
			);
			client.setQueryData<number>(notificationKeys.unreadCount, (count) =>
				Math.max(0, (count ?? 0) - 1),
			);
		},
	});
}

/** Marks everything read — optimistic, as above. */
export function useMarkAllNotificationsRead() {
	const { token } = useAuth();
	const client = useQueryClient();
	return useMutation({
		mutationFn: () => NotificationApi.markAllRead({ token: token! }),
		onMutate: async () => {
			await client.cancelQueries({ queryKey: notificationKeys.all });
			client.setQueryData<NotificationType[]>(notificationKeys.list, (rows) =>
				rows?.map((n) => (n.is_read ? n : { ...n, is_read: true })),
			);
			client.setQueryData<number>(notificationKeys.unreadCount, 0);
		},
	});
}
