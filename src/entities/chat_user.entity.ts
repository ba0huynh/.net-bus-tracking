import { z } from "zod";
import { ChatUserRoleTypes } from "@/common/types/entity.type";

export const ChatUserSchema = z.object({
	chatId: z.string(),
	userId: z.string(),
	role: z.enum(ChatUserRoleTypes),
	lastReadAt: z.string(),
});

// Type inference
export type ChatUser = z.infer<typeof ChatUserSchema>;
