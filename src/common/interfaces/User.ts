import type * as z from "zod";
import type { User as UserSchema } from "@/common/schemas/user.schema";

export type User = z.infer<typeof UserSchema>;
