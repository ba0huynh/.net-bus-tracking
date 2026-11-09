import type { NotificationType } from "./notification.type";

/**
 * Turns a notification's `data.screen` into a route this app actually has.
 *
 * The value is a hint, not a URL to trust: it is written server-side for the
 * push payload and does not line up with our routes one-for-one — the job one
 * is pluralised there and singular here, and the employer worker-list value
 * ships with no leading slash. Anything unrecognised resolves to null so an
 * unknown value cannot push a broken screen.
 *
 * See `docs/notifications.md` → Navigation.
 */
/**
 * Values that carry no id — matched whole rather than captured, since the
 * `build(match[1])` path below has nothing to hand them.
 */
const STATIC_ROUTES: { pattern: RegExp; route: string }[] = [
	// Sent when someone is invited to an organization. Deliberately not the
	// organization's own page: a pending invitee is not a member, so that screen
	// answers 403 for exactly the person this notification goes to.
	{
		pattern: /^\/?employer\/organizations\/invitations$/,
		route: "/organizations/invitations",
	},
];

const ROUTES: { pattern: RegExp; build: (id: string) => string }[] = [
	// `/jobs/{jobId}` server-side; the app's worker job detail is `/job/{jobId}`.
	{ pattern: /^\/?jobs\/([^/]+)$/, build: (id) => `/job/${id}` },
	{ pattern: /^\/?shifts\/([^/]+)$/, build: (id) => `/shifts/${id}` },
	// A reply or status change on the user's own support ticket.
	{ pattern: /^\/?support\/([^/]+)$/, build: (id) => `/support/${id}` },
	{
		pattern: /^\/?employer\/shifts\/([^/]+)$/,
		build: (id) => `/employer/shifts/${id}`,
	},
	{
		// Sent without a leading slash, unlike every other value.
		pattern: /^\/?employer\/jobs\/([^/]+)\/workers$/,
		build: (id) => `/employer/jobs/${id}/workers`,
	},
	// An invitee joined or declined — to the owner, whose organization page it
	// is. The app's organizations sit at the root, not under /employer.
	{
		pattern: /^\/?employer\/organizations\/([^/]+)$/,
		build: (id) => `/organizations/${id}`,
	},
];

export function resolveNotificationScreen(
	screen: string | undefined | null,
): string | null {
	if (!screen) return null;
	const trimmed = screen.trim();
	// Ahead of the id-carrying patterns: "invitations" would otherwise be read as
	// an organization id by anything matching a trailing segment.
	for (const { pattern, route } of STATIC_ROUTES) {
		if (pattern.test(trimmed)) return route;
	}
	for (const { pattern, build } of ROUTES) {
		const match = trimmed.match(pattern);
		if (match?.[1]) return build(match[1]);
	}
	return null;
}

/**
 * The profile of the person a notification is about — the worker who left a
 * shift, say. Only the one shape the app has a screen for; anything else is
 * null rather than a broken push.
 */
export function notificationProfileHref(notification: NotificationType) {
	const match = notification.data?.profile
		?.trim()
		.match(/^\/?user\/([^/?#]+)$/);
	return match?.[1] ? `/user/${match[1]}` : null;
}

/** Whether tapping the row goes anywhere — drives the chevron. */
export function notificationHref(notification: NotificationType) {
	return resolveNotificationScreen(notification.data?.screen);
}

/**
 * The headline. Either field can be the populated one, so this picks whichever
 * is there rather than assuming `title`.
 */
export function notificationHeadline(notification: NotificationType) {
	return notification.title ?? notification.message ?? "";
}

/** The second line — only when it is not already the headline. */
export function notificationBody(notification: NotificationType) {
	return notification.title ? notification.message : null;
}
