import * as z from "zod";
import { ChatMessageSchema } from "@/features/chat/stores/chat.type";
export const ReconnectSchema = z.object({
	lastMessages: z.array(ChatMessageSchema),
});
