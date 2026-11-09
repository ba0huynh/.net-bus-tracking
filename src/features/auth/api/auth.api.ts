import { parseData } from "@/common/functions/parseData";
import { AuthSchema } from "@/common/schemas/auth.schema";
import API_ROUTES from "@/constants/route";
import api from "@/utils/api";
import type AuthApiTypes from "./auth.api.type";

const AUTH_URL = API_ROUTES.auth;

/**
 * Not silenced: the server's `message` is the whole answer — success or the
 * reason it failed — and utils/api shows it as a toast, coloured by the status.
 */
async function signIn(
	body: AuthApiTypes["signIn"]["payload"],
): Promise<AuthApiTypes["signIn"]["response"]> {
	const res = await api.fetch(AUTH_URL.signin, { method: "POST", body });
	const json = (await res.json()) as Omit<
		AuthApiTypes["signIn"]["response"],
		"ok"
	>;
	return { ...json, ok: res.ok };
}

async function signUp(body: AuthApiTypes["signUp"]["payload"]) {
	return await api.fetchJson<AuthApiTypes["signUp"]["response"]>(
		AUTH_URL.signup,
		{
			method: "POST",
			body,
			silentMessage: true,
		},
	);
}

async function sendEmailVerification(
	body: AuthApiTypes["sendEmailVerification"]["payload"],
) {
	await api.fetch(AUTH_URL.emailVerification, { method: "POST", body });
}

async function verifyEmail(body: AuthApiTypes["verifyEmail"]["payload"]) {
	// Not silenced: no screen consumes this response yet, so the automatic toast
	// is the only thing that reports an `invalid-token` back to the user.
	return await api.fetchJson<AuthApiTypes["verifyEmail"]["response"]>(
		AUTH_URL.emailVerification,
		{
			method: "PUT",
			body,
		},
	);
}

async function signOut({ token, ...body }: AuthApiTypes["signOut"]["payload"]) {
	await api.fetch(AUTH_URL.signout, { method: "POST", body, token });
}

async function getSession(token: string) {
	return parseData(
		AuthSchema.nullable(),
		await api.fetchJson(AUTH_URL.session, {
			method: "GET",
			token,
		}),
	);
}

async function sendPasswordRecovery(
	body: AuthApiTypes["sendPasswordRecovery"]["payload"],
) {
	await api.fetch(AUTH_URL.passwordRecovery, { method: "POST", body });
}

async function resetPassword(body: AuthApiTypes["resetPassword"]["payload"]) {
	return await api.fetchJson<AuthApiTypes["resetPassword"]["response"]>(
		AUTH_URL.passwordRecovery,
		{
			// Same as `verifyEmail` — nothing renders this response, so the toast
			// stays on to surface an expired recovery link.
			method: "PUT",
			body,
		},
	);
}

/**
 * Whether the signed-in account has a password, and where a code would go.
 *
 * Call it every time the screen opens rather than caching it at login: the
 * answer changes the moment a password is set.
 */
async function getPasswordStatus() {
	return await api.fetchJson<AuthApiTypes["getPasswordStatus"]["response"]>(
		AUTH_URL.password,
		{ method: "GET", requiresAuth: true, silentMessage: true },
	);
}

/**
 * Emails a code to an account that signed up with Google or Apple.
 *
 * Each send replaces the previous code, so the earlier email stops working
 * the moment this resolves.
 */
async function sendPasswordCode() {
	return await api.fetchJson<AuthApiTypes["sendPasswordCode"]["response"]>(
		AUTH_URL.passwordCode,
		{ method: "POST", requiresAuth: true, silentMessage: true },
	);
}

/** Sets or changes the password. The session survives it — no re-login. */
async function setPassword(body: AuthApiTypes["setPassword"]["payload"]) {
	return await api.fetchJson<AuthApiTypes["setPassword"]["response"]>(
		AUTH_URL.password,
		{ method: "PUT", body, requiresAuth: true, silentMessage: true },
	);
}

async function googleOAuth({
	...params
}: AuthApiTypes["googleOAuth"]["payload"]) {
	return parseData(
		AuthSchema,
		await api.fetchJson(AUTH_URL.social.google, {
			method: "GET",
			params,
		}),
	);
}

async function appleOAuth(body: AuthApiTypes["appleOAuth"]["payload"]) {
	return await api.fetchJson<unknown>(AUTH_URL.social.apple, {
		method: "POST",
		body,
	});
}

const AuthApi = {
	signIn,
	signUp,
	sendEmailVerification,
	verifyEmail,
	signOut,
	getSession,
	sendPasswordRecovery,
	resetPassword,
	getPasswordStatus,
	sendPasswordCode,
	setPassword,
	googleOAuth,
	appleOAuth,
} as const;

export default AuthApi;
