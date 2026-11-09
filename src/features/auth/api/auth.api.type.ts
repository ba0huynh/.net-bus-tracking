import type { ApiResponse } from "@/common/types/api.type";
import type { Auth } from "@/features/auth/auth.type";

/**
 * Stable, kebab-case codes — safe to switch on. See `docs/auth-errors.md`.
 *
 * These replaced English prose ("Invalid credentials"), and failures now come
 * back at real HTTP statuses (401/403/409/400) rather than 200.
 */
export const AuthErrorCodes = {
	/** 401 — no credential account for that email. */
	NoAccount: "no-account",
	/** 401 — wrong password. */
	InvalidCredentials: "invalid-credentials",
	/** 403 — account exists, email never confirmed. */
	NotVerified: "not-verified",
	/** 403 — the email is suspended. No retry, no recovery flow. */
	AccountBanned: "account-banned",
	/** 409 — email already registered. */
	AccountExists: "account-exists",
	/** 400 — a verification or recovery link that expired or was wrong. */
	InvalidToken: "invalid-token",
} as const;
export type AuthErrorCode =
	(typeof AuthErrorCodes)[keyof typeof AuthErrorCodes];

/**
 * Codes from the set/change-password endpoints. Same envelope as the rest of
 * auth — see `docs/change-password.md`.
 */
export const PasswordErrorCodes = {
	/** 401 — wrong current password. Belongs under that field. */
	InvalidCurrentPassword: "invalid-current-password",
	/** 400 — wrong, expired, already used, or superseded by a resend. */
	InvalidCode: "invalid-code",
	/** 429 — five wrong codes. The code is discarded; retyping cannot work. */
	TooManyAttempts: "too-many-attempts",
	/** 409 — they do have a password: our `hasPassword` was stale. */
	PasswordAlreadySet: "password-already-set",
	/** 409 — they do not have one: stale the other way. */
	PasswordNotSet: "password-not-set",
	/** 400 — no address to send a code to. The feature is unavailable. */
	NoEmail: "no-email",
} as const;
export type PasswordErrorCode =
	(typeof PasswordErrorCodes)[keyof typeof PasswordErrorCodes];

/**
 * Every auth failure. `message` is already translated for the request's
 * locale — render it rather than mapping codes to local copy, so a wording
 * change lands without an app release.
 *
 * `error` is widened past the known codes on purpose: new ones may be added
 * server-side, and an unrecognised value has to fall through to the generic
 * branch rather than fail to compile.
 */
export type AuthFailure = {
	error?: AuthErrorCode | (string & {});
	message?: string;
};

type ResetPasswordResponse = AuthFailure;

type SignInPayload = {
	email: string;
	password: string;
};

type SignUpPayload = {
	name: string;
	password: string;
	email: string;
};

type SendEmailVerificationPayload = {
	email: string;
};

type VerifyEmailPayload = {
	token: string;
};

type SignOutPayload = {
	token: string;
	notificationToken?: string | null;
	deviceToken?: string | null;
};

type PasswordRecoveryPayload = {
	email: string;
};

type ResetPasswordPayload = {
	token: string;
	password: string;
};

type GoogleOAuthPayload = {
	idToken: string;
};

type AppleOAuthPayload = {
	identityToken: string;
	redirectUri?: string;
};

type SignUpResponse = AuthFailure;
/**
 * `{ message, data }`. `ok` is the HTTP status: on failure `data` is null and
 * `message` — already translated, and already shown as a toast by utils/api —
 * says why.
 */
type SigninResponse = ApiResponse<Auth | null> & { ok: boolean };

/** How an account can sign in today. */
export type AuthProvider = "credential" | "google" | "apple";

export type PasswordStatus = {
	/** `true` → confirm with the current password. `false` → with an emailed code. */
	hasPassword: boolean;
	/**
	 * Where a code would go — worth showing, since for a Google user this is
	 * their Google address and they may not expect it. `null` means the account
	 * has no address at all and cannot set a password.
	 */
	email: string | null;
	providers: AuthProvider[];
	/** Digits in the code. Read rather than hardcoded — it can change. */
	codeLength: number;
};

/** A 401 answers with the failure envelope instead, hence the partial. */
type PasswordStatusResponse = AuthFailure & Partial<PasswordStatus>;

type SendPasswordCodeResponse = AuthFailure & {
	email?: string;
	/** Drives the countdown; do not hardcode the 10 minutes. */
	expiresInMinutes?: number;
};

/**
 * Exactly one proof, never both and never neither — sending the wrong
 * combination is a 400 that means the client picked the wrong branch.
 */
type SetPasswordPayload =
	| { newPassword: string; currentPassword: string; code?: never }
	| { newPassword: string; code: string; currentPassword?: never };

type SetPasswordResponse = AuthFailure & {
	hasPassword?: boolean;
	email?: string;
};

type AuthApiTypes = {
	signIn: {
		payload: SignInPayload;
		response: SigninResponse;
	};
	signUp: {
		payload: SignUpPayload;
		response: SignUpResponse;
	};
	sendEmailVerification: {
		payload: SendEmailVerificationPayload;
	};
	verifyEmail: {
		payload: VerifyEmailPayload;
		response: AuthFailure;
	};
	signOut: {
		payload: SignOutPayload;
	};
	getSession: {
		payload: string;
		response: Auth | null;
	};
	sendPasswordRecovery: {
		payload: PasswordRecoveryPayload;
	};
	resetPassword: {
		payload: ResetPasswordPayload;
		response: ResetPasswordResponse;
	};
	getPasswordStatus: {
		response: PasswordStatusResponse;
	};
	sendPasswordCode: {
		response: SendPasswordCodeResponse;
	};
	setPassword: {
		payload: SetPasswordPayload;
		response: SetPasswordResponse;
	};
	googleOAuth: {
		payload: GoogleOAuthPayload;
	};
	appleOAuth: {
		payload: AppleOAuthPayload;
	};
};

export default AuthApiTypes;
