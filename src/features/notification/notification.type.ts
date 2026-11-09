import z from "zod";

/**
 * A stored notification. See `docs/notifications.md`.
 *
 * Written from the same place as the push, so what a user was pushed is what
 * they later find here — including when push failed or they have no device
 * token. The list no longer depends on delivery.
 */
export const notificationSchema = z.object({
	id: z.string(),
	createdAt: z.string(),
	/** The heading. Nullable — see the note on `message`. */
	title: z.string().nullable(),
	/**
	 * The body. **Can contain newlines** (`\n📅 28/08 11:00 - 15:00`), which are
	 * meant to be rendered.
	 *
	 * Both this and `title` are nullable and at least one is always present, but
	 * not necessarily the one you expect — so the headline is `title ?? message`
	 * and the other becomes the second line.
	 */
	message: z.string().nullable(),
	/**
	 * The push payload, stored verbatim. `data.screen` is where a tap should go,
	 * but both the object and the key can be absent: every row written before
	 * this existed has `data: null` and is permanently non-tappable.
	 */
	data: z
		.object({
			screen: z.string().optional(),
			/** The person it is about — `/user/{username}` — when there is one. */
			profile: z.string().optional(),
		})
		.nullable()
		.catch(null),
	/** Yours alone, even on a global notification. */
	is_read: z.boolean(),
	/**
	 * Sent to everybody rather than to one account. Its text can change after
	 * you have seen it — globals are stored once, not copied per user — so a
	 * cached row is not immutable; re-render from the latest fetch.
	 */
	isGlobal: z.boolean().catch(false),
});

export const unreadCountSchema = z.object({ count: z.number() });

export type NotificationType = z.infer<typeof notificationSchema>;
