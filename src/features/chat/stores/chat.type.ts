import z from "zod";
import { ChatSchema } from "@/entities/chat.entity";
import { ChatUserSchema } from "@/entities/chat_user.entity";
import { MessageSchema } from "@/entities/message.entity";
import { UserSchema } from "@/entities/user.entity";

export const ReplyToMessageSchema = z.object({
	id: z.string(),
	body: z.string(),
	type: MessageSchema.shape.type,
	sender: z.object({
		id: z.string(),
		name: z.string(),
	}),
});

export type ReplyToMessageType = z.infer<typeof ReplyToMessageSchema>;

export const ChatMessageSchema = MessageSchema.omit({
	senderId: true,
}).extend({
	sender: UserSchema.pick({ id: true, name: true, image: true }),
	isSent: z.boolean(),
	replyTo: ReplyToMessageSchema.nullish(),
});

export type ChatMessageType = z.infer<typeof ChatMessageSchema>;

export const ChatRoomSchema = ChatSchema.pick({
	id: true,
	image: true,
	name: true,
	type: true,
}).extend({
	allowToMessage: z.boolean(),
	/**
	 * Why sending is off, so the banner can say it the right way round: `me`
	 * (the viewer turned direct messages off), `them` (the other person did),
	 * `blocked` (a block either way, not said which), `admins` (a group where
	 * only admins send). Null when sending is allowed, and from a server that
	 * has not shipped the field — the banner then falls back to its old text.
	 */
	messageDisabledBy: z
		.enum(["me", "them", "blocked", "admins"])
		.nullish()
		.catch(null),
	/**
	 * Whether a call can be placed here. False for group chats, which have no
	 * 1:1 call, and whenever either side has calls switched off.
	 */
	allowToCall: z.boolean().catch(false),
	/**
	 * Who switched calls off, or null when nothing is blocking one.
	 *
	 * `"me"` wins when both sides have it off — it is the one the user can act
	 * on, and blaming the other person would send them to the wrong screen.
	 * Null for a group: no one chose that, so nothing is explained.
	 */
	callDisabledBy: z.enum(["me", "them"]).nullish().catch(null),
	ownerId: z.string(),
	/** A group where only selected people may send. Absent from older servers. */
	onlyOwnerCanSend: z.boolean().catch(false),
	/**
	 * Who may send in a group: everyone ("member") or only the owner and the
	 * admins they chose ("admin"). Absent from older servers, which only send
	 * `onlyOwnerCanSend`.
	 */
	rightToSendMessages: z.enum(["member", "admin"]).catch("member"),
	/**
	 * Whether `image` is a picture someone set. False for a chat with none, whose
	 * `image` is still the default profile photo. Older servers do not say, and
	 * the picture is then shown as it was.
	 */
	hasImage: z.boolean().catch(true),
	/** The viewer's role in the chat. Absent from older servers, which only send `ownerId`. */
	role: z.enum(["owner", "admin", "member"]).catch("member"),
	/** Whether this user gets a push for the chat's new messages. On from servers that do not say. */
	notificationsEnabled: z.boolean().catch(true),
	otherUserId: z.string().nullable(),
	/** The ticket a support chat belongs to; null for every other chat. */
	supportTicketId: z.string().nullish().catch(null),
});

export const ChatMemberSchema = ChatUserSchema.pick({
	chatId: true,
	lastReadAt: true,
}).extend(UserSchema.pick({ image: true, id: true, name: true }).shape);
/** A member of a group, with the role that decides who may send. */
export const ChatSenderMemberSchema = z.object({
	id: z.string(),
	name: z.string(),
	image: z.string().nullable().optional(),
	role: z.enum(["owner", "admin", "member"]),
	isMe: z.boolean(),
});
export type ChatSenderMemberType = z.infer<typeof ChatSenderMemberSchema>;
/** A group's invite link, as its owner or an admin sees it. */
export const ChatInviteLinkSchema = z.object({
	id: z.string(),
	code: z.string(),
	createdAt: z.string(),
	/** Null: never expires. */
	expiresAt: z.string().nullable(),
	/** Null: no limit. */
	maxUses: z.number().nullable(),
	useCount: z.number(),
});
export type ChatInviteLinkType = z.infer<typeof ChatInviteLinkSchema>;

/** What the join screen shows before someone joins through a link. */
export const ChatInvitePreviewSchema = z.object({
	chatId: z.string(),
	name: z.string().nullable(),
	image: z.string().nullable(),
	memberCount: z.number(),
	invitedBy: z.object({ id: z.string(), name: z.string() }).nullable(),
	alreadyMember: z.boolean(),
});
export type ChatInvitePreviewType = z.infer<typeof ChatInvitePreviewSchema>;
export type ChatRoomType = z.infer<typeof ChatRoomSchema>;
export type ChatMemberType = z.infer<typeof ChatMemberSchema>;
