import { z } from "zod";
import { MessageTypes } from "@/common/types/entity.type";

export const MessageSchema = z.object({
	id: z.string(),
	createdAt: z.string(),
	chatId: z.string().nullish(),
	reportId: z.string().nullish(),
	senderId: z.string(),
	body: z.string(),
	type: z.enum(MessageTypes), // Replace with your MessageT values
	replyToId: z.string().nullish(),
});

// Type inference
export type MessageType = z.infer<typeof MessageSchema>;
