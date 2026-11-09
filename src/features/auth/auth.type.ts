import type { ImagePickerAsset } from "expo-image-picker";
import * as z from "zod";
import { UserSchema } from "@/entities/user.entity";
import type AuthApiTypes from "@/features/auth/api/auth.api.type";
import type { AuthSchema } from "../../common/schemas/auth.schema";

export type Auth = z.infer<typeof AuthSchema>;
export type EmailAction = "email-verification" | "password-recovery";

export interface AuthState {
	auth: null | Auth;
	isLoading: boolean;
}

export interface AuthContextValue {
	/** `revoke: false` ends the session locally but keeps the token valid. */
	signOut: (options?: { revoke?: boolean }) => Promise<void>;
	signInWithGoogle: () => Promise<void>;
	/** `sentToken`: the token the init request carried, or null if none. */
	init: (auth: Auth | null, sentToken: string | null) => void;
	/** `navigateBack: false` keeps the caller's screen mounted. */
	handleSigninSuccess: (
		auth: Auth,
		options?: { navigateBack?: boolean },
	) => void;
	signInWithApple: () => Promise<void>;
	handleEmail: (email: string, type: EmailAction) => Promise<void>;
	onSigninSuccess: (cb: (auth: Auth) => void) => () => void; // returns unsubscribe fn
	showAuthModal: () => void;
	updateUser: (data: UpdateUserType) => Promise<void>;
	/** Local-only patch of the cached session user; makes no request. */
	patchUser: (patch: Partial<Auth["user"]>) => void;
	resetPassword: (
		payload: AuthApiTypes["resetPassword"]["payload"],
	) => Promise<AuthApiTypes["resetPassword"]["response"]>;
	state: AuthState;
	token: string | null;
}
const ImagePickerAssetSchema = z.custom<ImagePickerAsset>();

const UpdateUserSchema = UserSchema.omit({ id: true })
	.extend({ image: z.union([ImagePickerAssetSchema, z.string()]).nullable() })
	.partial()
	.strict();
export type UpdateUserType = z.infer<typeof UpdateUserSchema>;
