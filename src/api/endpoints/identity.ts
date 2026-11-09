import { api, buildUrl } from "../client";
import type {
	Paged,
	Role,
	SearchParams,
	UpdateMeRequest,
	UpdateRolePermissionsRequest,
	UpdateUserRolesRequest,
	UpdateUserStatusRequest,
	User,
	Uuid,
} from "../types";

/** IdentityAccess — sign-in, the session user, users and roles. */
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

	// Admin: users.roles.manage
	listUsers: (params: SearchParams) =>
		api.get<Paged<User>>("/api/v1/admin/users", params),
	getUser: (userId: Uuid) => api.get<User>(`/api/v1/admin/users/${userId}`),
	updateUserStatus: (userId: Uuid, body: UpdateUserStatusRequest) =>
		api.patch<User>(`/api/v1/admin/users/${userId}/status`, body),
	/** Super Admin only. */
	updateUserRoles: (userId: Uuid, body: UpdateUserRolesRequest) =>
		api.put<User>(`/api/v1/admin/users/${userId}/roles`, body),
	listRoles: () => api.get<Paged<Role>>("/api/v1/admin/roles"),
	/** Super Admin only. */
	updateRolePermissions: (roleId: string, body: UpdateRolePermissionsRequest) =>
		api.put<Role>(`/api/v1/admin/roles/${roleId}/permissions`, body),
};
