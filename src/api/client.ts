import env from "@/../env";
import { localeHeaders } from "@/features/locale/locale.store";
import type { ProblemDetails } from "./types";

/**
 * The one way the app talks to the backend.
 *
 * Follows the conventions at the top of the API doc:
 * - auth is a cookie session, so every request is sent `credentials: include`;
 * - requests that change data carry `X-CSRF-TOKEN`, read once from
 *   GET /auth/csrf and kept until sign-out or a refusal;
 * - commands the doc marks with `Idempotency-Key` get one per call;
 * - errors come back as `application/problem+json` and are thrown as ApiError.
 *
 * With EXPO_PUBLIC_USE_MOCK_API=true the same requests are answered by the
 * in-app mock backend instead of the network (see ./mock).
 */

const REQUEST_TIMEOUT_MS = 20_000;
export const CSRF_HEADER = "X-CSRF-TOKEN";
const IDEMPOTENCY_HEADER = "Idempotency-Key";

type Method = "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
type QueryValue = string | number | boolean | null | undefined;

export type RequestOptions = {
	method?: Method;
	query?: Record<string, QueryValue>;
	body?: unknown;
	/**
	 * `true` makes a fresh key for this call. Pass a string to reuse a key when
	 * retrying the same command, as the doc asks.
	 */
	idempotencyKey?: string | true;
	/** Return the body as text (CSV export) instead of parsing JSON. */
	responseType?: "json" | "text";
	signal?: AbortSignal;
};

/** A refusal from the API, with the problem details it sent. */
export class ApiError extends Error {
	readonly status: number;
	readonly code: string;
	readonly detail: string;
	readonly errors?: Record<string, string[]>;

	constructor(problem: ProblemDetails) {
		super(problem.detail || problem.code || `HTTP ${problem.status}`);
		this.name = "ApiError";
		this.status = problem.status;
		this.code = problem.code;
		this.detail = problem.detail;
		this.errors = problem.errors;
	}
}

/** The request never answered, or the network was unreachable. */
export class NetworkError extends Error {
	constructor(
		message: string,
		readonly timedOut = false,
	) {
		super(message);
		this.name = "NetworkError";
	}
}

export const isApiError = (e: unknown): e is ApiError => e instanceof ApiError;
export const isUnauthorized = (e: unknown) => isApiError(e) && e.status === 401;

// ─── Session hooks ──────────────────────────────────────────────────────────

type UnauthorizedListener = () => void;
const unauthorizedListeners = new Set<UnauthorizedListener>();

/** Called whenever a request comes back 401 — the session is gone. */
export function onUnauthorized(listener: UnauthorizedListener) {
	unauthorizedListeners.add(listener);
	return () => unauthorizedListeners.delete(listener);
}

// ─── CSRF ───────────────────────────────────────────────────────────────────

let csrfToken: string | null = null;
let csrfRequest: Promise<string | null> | null = null;

export function clearCsrfToken() {
	csrfToken = null;
	csrfRequest = null;
}

async function getCsrfToken(): Promise<string | null> {
	if (csrfToken) return csrfToken;
	csrfRequest ??= send<{ token: string }>("/auth/csrf", {}, false)
		.then((r) => {
			csrfToken = r?.token ?? null;
			return csrfToken;
		})
		// Signed out, or the endpoint is not there yet: send without it and let
		// the server decide.
		.catch(() => null)
		.finally(() => {
			csrfRequest = null;
		});
	return csrfRequest;
}

// ─── Helpers ────────────────────────────────────────────────────────────────

/** RFC 4122 v4. Hermes has no `crypto.randomUUID`. */
export function newIdempotencyKey(): string {
	return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
		const r = (Math.random() * 16) | 0;
		return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
	});
}

export function buildUrl(path: string, query?: RequestOptions["query"]) {
	let url = `${env.API_URL}${path}`;
	if (query) {
		const params = new URLSearchParams();
		for (const [key, value] of Object.entries(query)) {
			if (value === undefined || value === null || value === "") continue;
			params.append(key, String(value));
		}
		const qs = params.toString();
		if (qs) url += `?${qs}`;
	}
	return url;
}

async function toProblem(response: Response): Promise<ProblemDetails> {
	const fallback: ProblemDetails = {
		status: response.status,
		code: `HTTP_${response.status}`,
		detail: response.statusText || `HTTP ${response.status}`,
	};
	try {
		const json = await response.json();
		if (json && typeof json === "object") {
			return {
				status: json.status ?? response.status,
				code: json.code ?? fallback.code,
				// ASP.NET's own ProblemDetails uses `title` when there is no `detail`.
				detail: json.detail ?? json.title ?? fallback.detail,
				errors: json.errors,
			};
		}
	} catch {
		// Not JSON: an HTML error page or an empty body.
	}
	return fallback;
}

let mockFetch: typeof fetch | null = null;
async function transport(url: string, init: RequestInit): Promise<Response> {
	if (env.USE_MOCK_API) {
		// Loaded on first use so a real build never parses the mock data.
		mockFetch ??= (await import("./mock/mock-server")).mockFetch;
		return mockFetch(url, init);
	}
	return fetch(url, init);
}

// ─── Request ────────────────────────────────────────────────────────────────

async function send<T>(
	path: string,
	options: RequestOptions,
	withCsrf: boolean,
	isRetry = false,
): Promise<T> {
	const method = options.method ?? "GET";
	const headers: Record<string, string> = {
		Accept: "application/json, application/problem+json, text/csv",
		...localeHeaders(),
	};
	if (options.body !== undefined) headers["Content-Type"] = "application/json";
	if (withCsrf) {
		const token = await getCsrfToken();
		if (token) headers[CSRF_HEADER] = token;
	}
	if (options.idempotencyKey) {
		headers[IDEMPOTENCY_HEADER] =
			options.idempotencyKey === true
				? newIdempotencyKey()
				: options.idempotencyKey;
	}

	const controller = new AbortController();
	const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
	options.signal?.addEventListener("abort", () => controller.abort());

	let response: Response;
	try {
		response = await transport(buildUrl(path, options.query), {
			method,
			headers,
			body:
				options.body === undefined ? undefined : JSON.stringify(options.body),
			credentials: "include",
			signal: controller.signal,
		});
	} catch (error) {
		if (options.signal?.aborted) throw error;
		throw new NetworkError(
			controller.signal.aborted
				? `Request timed out: ${method} ${path}`
				: `Network request failed: ${method} ${path}`,
			controller.signal.aborted,
		);
	} finally {
		clearTimeout(timer);
	}

	if (!response.ok) {
		const problem = await toProblem(response);
		if (response.status === 401) {
			clearCsrfToken();
			for (const listener of unauthorizedListeners) listener();
		}
		// A stale CSRF token: read a new one and try once more.
		if (
			response.status === 403 &&
			withCsrf &&
			!isRetry &&
			/csrf|antiforgery/i.test(problem.code)
		) {
			clearCsrfToken();
			return send<T>(path, options, withCsrf, true);
		}
		throw new ApiError(problem);
	}

	if (response.status === 204) return undefined as T;
	if (options.responseType === "text") return (await response.text()) as T;
	const type = response.headers.get("content-type") ?? "";
	if (!type.includes("json")) return (await response.text()) as T;
	return (await response.json()) as T;
}

/** Calls the API. Writes get the CSRF header; reads do not need it. */
export function apiRequest<T>(path: string, options: RequestOptions = {}) {
	const method = options.method ?? "GET";
	return send<T>(path, options, method !== "GET");
}

export const api = {
	get: <T>(
		path: string,
		query?: RequestOptions["query"],
		signal?: AbortSignal,
	) => apiRequest<T>(path, { query, signal }),
	post: <T>(
		path: string,
		body?: unknown,
		opts?: Omit<RequestOptions, "body">,
	) => apiRequest<T>(path, { ...opts, method: "POST", body }),
	put: <T>(path: string, body?: unknown, opts?: Omit<RequestOptions, "body">) =>
		apiRequest<T>(path, { ...opts, method: "PUT", body }),
	patch: <T>(
		path: string,
		body?: unknown,
		opts?: Omit<RequestOptions, "body">,
	) => apiRequest<T>(path, { ...opts, method: "PATCH", body }),
	delete: <T = void>(path: string, opts?: Omit<RequestOptions, "body">) =>
		apiRequest<T>(path, { ...opts, method: "DELETE" }),
};

/** A human sentence for any error a query or mutation can throw. */
export function errorMessage(error: unknown, fallback: string): string {
	if (isApiError(error)) {
		const fieldErrors = error.errors
			? Object.values(error.errors).flat().filter(Boolean)
			: [];
		return (
			[error.detail, ...fieldErrors].filter(Boolean).join("\n") || fallback
		);
	}
	if (error instanceof Error && error.message) return error.message;
	return fallback;
}
