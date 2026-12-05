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
	OperationsRead: "operations.read",
	FleetRead: "fleet.read",
	FleetManage: "fleet.manage",
	ReportsRead: "reports.read",
	AssignmentsManage: "assignments.manage",
	AlertsManage: "alerts.manage",
	UsersRolesManage: "users.roles.manage",
	AuditRead: "audit.read",
} as const;

export type Permission = (typeof Permissions)[keyof typeof Permissions];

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

/** Can open the driver side: the Driver role or any driver permission. */
export function canDrive(user: User | null | undefined) {
	return (
		hasRole(user, "Driver") ||
		DRIVER_PERMISSIONS.some((p) => hasPermission(user, p))
	);
}
