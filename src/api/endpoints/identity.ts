import { api, buildUrl } from "../client";
import type { UpdateMeRequest, User } from "../types";

/** IdentityAccess — sign-in and the session user. */
export const identityApi = {
	/**
	 * GET /auth/google/start — opened in a browser, never fetched. The backend
	 * runs Google OIDC, sets the session cookie, then redirects to `returnUrl`
	 * (which must be on its allowlist).
	 */
	googleStartUrl: (returnUrl: string) =>
		buildUrl("/auth/google/start", { returnUrl }),

	logout: () => api.post<void>("/auth/logout"),

	getMe: () => api.get<User>("/api/v1/me"),
	updateMe: (body: UpdateMeRequest) => api.patch<User>("/api/v1/me", body),
};
