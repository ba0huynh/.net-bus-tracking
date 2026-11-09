import * as z from "zod";
import { UserSchema } from "@/entities/user.entity";

export const AuthSchema = z.object({
	session: z.object({
		expiresAt: z.string(),
		token: z.string(),
	}),
	user: UserSchema,
});
