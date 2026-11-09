import type { User } from "@/api/types";

/** Permission codes named in the API doc. */
export const Permissions = {
	TransitReadPublic: "transit.read.public",
	FavoritesManageOwn: "favorites.manage.own",
	TripReadAssigned: "trip.read.assigned",
	TripExecuteAssigned: "trip.execute.assigned",
	LocationPublishAssigned: "location.publish.assigned",
	NetworkManage: "network.manage",
	ScheduleManage: "schedule.manage",
	OperationsReadAll: "operations.read.all",
	AssignmentsManage: "assignments.manage",
	AlertsManage: "alerts.manage",
	UsersRolesManage: "users.roles.manage",
	AuditRead: "audit.read",
} as const;

export type Permission = (typeof Permissions)[keyof typeof Permissions];

const ADMIN_PERMISSIONS: string[] = [
	Permissions.NetworkManage,
	Permissions.ScheduleManage,
	Permissions.OperationsReadAll,
	Permissions.AssignmentsManage,
	Permissions.AlertsManage,
	Permissions.UsersRolesManage,
	Permissions.AuditRead,
];

const DRIVER_PERMISSIONS: string[] = [
	Permissions.TripReadAssigned,
	Permissions.TripExecuteAssigned,
	Permissions.LocationPublishAssigned,
];

export function hasPermission(user: User | null | undefined, code: string) {
	return !!user?.permissions?.includes(code);
}

export function hasRole(user: User | null | undefined, role: string) {
	const wanted = role.toLowerCase();
	return !!user?.roles?.some((r) => r.toLowerCase() === wanted);
}

export function isSuperAdmin(user: User | null | undefined) {
	return hasRole(user, "SuperAdmin") || hasRole(user, "Super Admin");
}

/** Can open the driver side: the Driver role or any driver permission. */
export function canDrive(user: User | null | undefined) {
	return (
		hasRole(user, "Driver") ||
		DRIVER_PERMISSIONS.some((p) => hasPermission(user, p))
	);
}

/** Can open the admin side: an admin role or any admin permission. */
export function canAdminister(user: User | null | undefined) {
	return (
		hasRole(user, "Admin") ||
		isSuperAdmin(user) ||
		ADMIN_PERMISSIONS.some((p) => hasPermission(user, p))
	);
}
