import Toast from "react-native-toast-message";
import useAuthStore from "@/features/auth/hooks/auth.store";
import { localeHeaders } from "@/features/locale/locale.store";
import { useSellerTermsStore } from "@/features/seller-terms/seller-terms.store";
import i18n from "@/i18n";

type METHOD = "GET" | "POST" | "PUT" | "DELETE" | "PATCH";

/**
 * How long a request may stall before it is given up on.
 *
 * `fetch` has no timeout of its own: a connection that opens and then goes
 * quiet — a half-open socket, a proxy that never answers, a captive network —
 * leaves the promise pending for as long as the app lives. Anything awaiting
 * it waits forever, which is how a single stalled call used to leave the
 * splash screen up and the sign-in button spinning with nothing said.
 */
const REQUEST_TIMEOUT_MS = 20000;

/** Thrown instead of hanging when a call needs a session and there is none. */
export class AuthRequiredError extends Error {
	constructor() {
		super("auth-required");
		this.name = "AuthRequiredError";
	}
}

/** Thrown when a request passed REQUEST_TIMEOUT_MS without answering. */
export class RequestTimeoutError extends Error {
	constructor(url: string) {
		super(`request timed out: ${url}`);
		this.name = "RequestTimeoutError";
	}
}
/**
 * 403 codes answered here for every request, whatever screen sent it — see
 * `handleForbidden`. Same `{ error, message }` envelope as the 401s.
 */
export const ModerationErrorCodes = {
	/** The account is banned: signed out here, on any request. */
	AccountBanned: "account-banned",
	/** Posting or applying is restricted until `expiresAt` (null: for good). */
	AccountRestricted: "account-restricted",
	/** A job was created before the seller commitment was accepted. */
	SellerTermsRequired: "seller-terms-required",
} as const;

/** Refusals already explained to the user by `handleForbidden`. */
const handledResponses = new WeakSet<Response>();

/**
 * Whether this refusal was already explained (a toast, the seller commitment,
 * a sign-out). A caller that would show its own "could not save" skips it.
 */
export function wasHandledGlobally(response: Response) {
	return handledResponses.has(response);
}

/** Thrown by a caller for a refusal `wasHandledGlobally`: say nothing more. */
export class HandledRefusalError extends Error {
	constructor(status: number) {
		super(`refusal already handled: ${status}`);
		this.name = "HandledRefusalError";
	}
}

type ARGS = {
	body?: any;
	method: METHOD;
	token?: string | null;
	params?: Record<string, string | string[] | number>;
	requiresAuth?: boolean;
	/**
	 * Suppresses the automatic toast for this call.
	 *
	 * For callers that render the server's `message` themselves — the auth
	 * screens put it in a form alert with a next step attached — the toast
	 * would be the same sentence twice.
	 */
	silentMessage?: boolean;
	/**
	 * Overrides REQUEST_TIMEOUT_MS for a call known to be slow — the AI job
	 * assistant waits 30–70 s for the model, and was always cut off at 20.
	 */
	timeoutMs?: number;
};
/**
 * Resolves once the saved session has been read back on launch, or after
 * `timeoutMs` regardless.
 *
 * A screen opened cold — a link, a notification tap, a refreshed web page —
 * asks for its data before the stored token has been loaded. Deciding "signed
 * out" at that moment sent people who were signed in all along to the sign-in
 * screen; waiting the moment it takes is the fix for every screen at once.
 */
function waitForAuthLoaded(timeoutMs = 10_000): Promise<void> {
	if (!useAuthStore.getState().isLoading) return Promise.resolve();
	return new Promise((resolve) => {
		const timer = setTimeout(done, timeoutMs);
		const unsubscribe = useAuthStore.subscribe((s) => {
			if (!s.isLoading) done();
		});
		function done() {
			clearTimeout(timer);
			unsubscribe();
			resolve();
		}
	});
}

async function fetchApi(
	url: string,
	{ body, method, token, params, requiresAuth, silentMessage, timeoutMs }: ARGS,
) {
	let finalUrl = url;
	if (requiresAuth && !token && !useAuthStore.getState().auth)
		await waitForAuthLoaded();
	const finalToken =
		token || useAuthStore.getState().auth?.session.token || null;
	if (requiresAuth && !finalToken) {
		useAuthStore.getState().handleShowAuthModal();
		// Throws rather than returning a promise that never settles. The old
		// `new Promise(() => {})` did stop the caller continuing, but it also
		// never released it: every `await` on this path stayed pending for the
		// rest of the session, so whatever was waiting — a splash screen, a
		// button spinner — waited for ever too.
		throw new AuthRequiredError();
	}
	if (params) {
		const searchParams = new URLSearchParams();
		for (const [key, value] of Object.entries(params)) {
			if (Array.isArray(value)) {
				for (const item of value) {
					searchParams.append(key, item);
				}
			} else if (value !== undefined) {
				searchParams.append(key, value.toString());
			}
		}
		finalUrl += `?${searchParams.toString()}`;
	}
	console.log(
		`<====================>\n${finalUrl} - ${method}\nBody: ${JSON.stringify(body)}\nToken: ${finalToken}\n<====================>`,
	);

	// Every request carries a deadline — see REQUEST_TIMEOUT_MS. The timer is
	// always cleared, including on a network failure, so a finished request
	// leaves nothing pending behind it.
	const controller = new AbortController();
	const timer = setTimeout(
		() => controller.abort(),
		timeoutMs ?? REQUEST_TIMEOUT_MS,
	);
	let response: Response;
	try {
		response = await fetch(finalUrl, {
			method,
			body: JSON.stringify(body),
			headers: {
				"Content-Type": "application/json",
				...localeHeaders(),
				...(finalToken ? { Authorization: `Bearer ${finalToken}` } : {}),
			},
			signal: controller.signal,
		});
	} catch (error) {
		// An abort surfaces as a generic AbortError, which tells the caller
		// nothing about why. Named here so a timeout can be told apart from a
		// real network failure in logs and in error copy.
		if (controller.signal.aborted) throw new RequestTimeoutError(finalUrl);
		throw error;
	} finally {
		clearTimeout(timer);
	}
	if (
		response.status === 401 &&
		finalToken &&
		finalToken === useAuthStore.getState().auth?.session.token
	) {
		// Even for silenced calls: the user has just been signed out and
		// needs to know why, whatever screen fired the request.
		await handleSessionExpired(response);
		return response;
	}
	// Even for silenced calls: these are the user's account state, not the
	// caller's business, and only this layer sees every request.
	if (
		response.status === 403 &&
		(await handleForbidden(response, finalToken))
	) {
		handledResponses.add(response);
		return response;
	}
	if (!silentMessage) await notifyResponseMessage(response);
	return response;
}

/** `HH:mm dd/MM/yyyy` in the phone's time zone. */
function formatEndDate(iso: string) {
	const d = new Date(iso);
	if (Number.isNaN(d.getTime())) return iso;
	const p = (n: number) => String(n).padStart(2, "0");
	return `${p(d.getHours())}:${p(d.getMinutes())} ${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`;
}

/**
 * The moderation refusals (`ModerationErrorCodes`). True when the response was
 * one of them and has been dealt with — the generic toast is then skipped.
 */
async function handleForbidden(response: Response, token: string | null) {
	if (!response.headers.get("content-type")?.includes("json")) return false;
	let json: {
		error?: unknown;
		code?: unknown;
		message?: unknown;
		expiresAt?: unknown;
		data?: { error?: unknown; expiresAt?: unknown } | null;
	};
	try {
		json = await response.clone().json();
	} catch {
		return false;
	}
	const code = json?.error ?? json?.code ?? json?.data?.error;
	const serverMessage =
		typeof json?.message === "string" && json.message
			? json.message
			: undefined;

	if (code === ModerationErrorCodes.AccountBanned) {
		// Only the session this device holds: a refused sign-in is the sign-in
		// screen's to show, and an old token says nothing about this one.
		if (!token || token !== useAuthStore.getState().auth?.session.token)
			return false;
		const { onSessionExpired } = useAuthStore.getState();
		// Cleared first so the requests failing in the same moment do not sign
		// out or toast a second time.
		useAuthStore.setState({ auth: null });
		Toast.show({
			type: "error",
			text1: i18n.t("moderation.accountBannedTitle"),
			text2: serverMessage ?? i18n.t("moderation.accountBanned"),
			visibilityTime: 8000,
		});
		onSessionExpired?.();
		return true;
	}

	if (code === ModerationErrorCodes.AccountRestricted) {
		const expiresAt = json?.expiresAt ?? json?.data?.expiresAt;
		Toast.show({
			type: "error",
			text1: serverMessage ?? i18n.t("moderation.restrictedTitle"),
			text2:
				typeof expiresAt === "string" && expiresAt
					? i18n.t("moderation.restrictedUntil", {
							date: formatEndDate(expiresAt),
						})
					: i18n.t("moderation.restrictedPermanent"),
			visibilityTime: 8000,
		});
		return true;
	}

	if (code === ModerationErrorCodes.SellerTermsRequired) {
		// The app thought it was accepted (an older cached user): show it now.
		// Nothing waits on it — the employer creates the job again afterwards.
		void useSellerTermsStore.getState().request();
		return true;
	}
	return false;
}

/**
 * The session this device holds stopped working — expired, signed out on
 * another device, or removed by an admin. Signs out here and says so once.
 *
 * Only for the current session's own token: a 401 on some other token (the
 * dev account switcher trying a saved one, a session check at start-up) says
 * nothing about whether the user is still signed in. The store's `auth` is
 * cleared first, so the other requests that fail in the same moment see no
 * current token and do not sign out or toast a second time.
 */
async function handleSessionExpired(response: Response) {
	const { onSessionExpired } = useAuthStore.getState();
	useAuthStore.setState({ auth: null });

	let message: string | undefined;
	try {
		const json = await response.clone().json();
		if (typeof json?.message === "string" && json.message)
			message = json.message;
	} catch {
		// An older server answered with plain text; fall back to our copy.
	}
	Toast.show({
		type: "error",
		text1: message ?? i18n.t("common.sessionExpired"),
	});
	onSessionExpired?.();
}

/**
 * Servers answer with a bare `{ message }` envelope to say something meant for
 * the user — a validation failure, a "not allowed", a plain confirmation.
 * NestJS sends an array of strings for validation errors, hence both shapes.
 *
 * No response schema in the app has a top-level `message` field, so this never
 * fires on real payload data.
 */
function showResponseMessage(json: unknown, ok: boolean) {
	if (!json || typeof json !== "object" || Array.isArray(json)) return;
	const { message, data } = json as { message?: unknown; data?: unknown };
	// Endpoints that answer in a `{ message, data }` envelope report a refusal
	// as `data.error` on a 200 — the HTTP status alone would show it in a
	// success toast.
	const isRefusal =
		!!data && typeof data === "object" && !!(data as { error?: unknown }).error;
	const text = Array.isArray(message)
		? message
				.filter((line): line is string => typeof line === "string")
				.join("\n")
		: typeof message === "string"
			? message
			: "";
	if (!text) return;
	Toast.show({ type: ok && !isRefusal ? "success" : "error", text1: text });
}

/**
 * Reads the body off a clone so the caller still receives an unconsumed
 * response. A body that is not JSON (a 204, an HTML error page) simply carries
 * no message, so a parse failure is the answer rather than a problem.
 */
async function notifyResponseMessage(response: Response) {
	if (!response.headers.get("content-type")?.includes("json")) return;
	try {
		showResponseMessage(await response.clone().json(), response.ok);
	} catch {
		// Not a JSON body after all — nothing to report.
	}
}

async function fetchJson<T>(url: string, args: ARGS) {
	const data = await fetchApi(url, args);
	return (await data.json()) as T;
}

const api = {
	fetchJson,
	fetch: fetchApi,
} as const;
export default api;
