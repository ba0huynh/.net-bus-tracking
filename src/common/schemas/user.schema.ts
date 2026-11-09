import { UserSchema } from "@/entities/user.entity";

export const User = UserSchema.pick({ id: true, name: true, image: true });
