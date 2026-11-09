import { z } from "zod";
import { ChatTypes, ChatUserRoleTypes } from "@/common/types/entity.type";

export const ChatSchema = z.object({
	id: z.string(),
	type: z.enum(ChatTypes), // Replace with your specific ChatT values
	name: z.string().nullable(),
	image: z.string().nullable(),
	rightToSendMessages: z.enum(ChatUserRoleTypes), // Replace with your specific ChatUserRoleType values
});

// Type inference
export type ChatType = z.infer<typeof ChatSchema>;
