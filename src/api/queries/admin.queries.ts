import { keepPreviousData, useMutation, useQuery } from "@tanstack/react-query";
import { useSession } from "@/features/auth/session";
import { queryClient } from "@/features/query/query-client";
import { newIdempotencyKey } from "../client";
import { alertsApi } from "../endpoints/alerts";
import { fleetApi } from "../endpoints/fleet";
import { identityApi } from "../endpoints/identity";
import { networkApi } from "../endpoints/network";
import { operationsApi } from "../endpoints/operations";
import { schedulingApi } from "../endpoints/scheduling";
import { qk } from "../query-keys";
import type {
	AdminTripsParams,
	AuditLogParams,
	CreateAssignmentRequest,
	Paged,
	ReplacePatternStopsRequest,
	ReplaceStopTimesRequest,
	ReportKind,
	ReportParams,
	SearchParams,
	SnapshotParams,
	TripCommandRequest,
	UpdateUserStatusRequest,
} from "../types";

/** The admin resources with a list screen. */
export type AdminResource =
	| "routes"
	| "stops"
	| "patterns"
	| "calendars"
	| "tripPlans"
	| "vehicles"
	| "drivers"
	| "alerts"
	| "users"
	| "roles"
	| "auditLogs";

// biome-ignore lint/suspicious/noExplicitAny: one table for many resource types
type Any = any;
type Id = number | string;

const list: Record<AdminResource, (p: Any) => Promise<Paged<Any>>> = {
	routes: networkApi.adminListRoutes,
	stops: networkApi.adminListStops,
	patterns: networkApi.adminListPatterns,
	calendars: schedulingApi.listCalendars,
	tripPlans: schedulingApi.listTripPlans,
	vehicles: fleetApi.listVehicles,
	drivers: fleetApi.listDrivers,
	alerts: alertsApi.listAlerts,
	users: identityApi.listUsers,
	roles: () => identityApi.listRoles(),
	auditLogs: alertsApi.listAuditLogs,
};

const create: Partial<Record<AdminResource, (body: Any) => Promise<Any>>> = {
	routes: networkApi.createRoute,
	stops: networkApi.createStop,
	patterns: networkApi.createPattern,
	calendars: schedulingApi.createCalendar,
	tripPlans: schedulingApi.createTripPlan,
	vehicles: fleetApi.createVehicle,
	drivers: fleetApi.createDriver,
	alerts: alertsApi.createAlert,
};

const update: Partial<
	Record<AdminResource, (id: Any, body: Any) => Promise<Any>>
> = {
	routes: networkApi.updateRoute,
	stops: networkApi.updateStop,
	patterns: networkApi.updatePattern,
	calendars: schedulingApi.updateCalendar,
	tripPlans: schedulingApi.updateTripPlan,
	vehicles: fleetApi.updateVehicle,
	drivers: fleetApi.updateDriver,
	alerts: alertsApi.updateAlert,
};

const publish: Partial<
	Record<AdminResource, (id: number, key?: string) => Promise<Any>>
> = {
	routes: networkApi.publishRoute,
	patterns: networkApi.publishPattern,
	calendars: schedulingApi.publishCalendar,
	tripPlans: schedulingApi.publishTripPlan,
	alerts: alertsApi.publishAlert,
};

export const adminCapabilities = (resource: AdminResource) => ({
	canCreate: !!create[resource],
	canEdit: !!update[resource],
	canPublish: !!publish[resource],
});

const refresh = (resource: string) =>
	queryClient.invalidateQueries({ queryKey: qk.admin.resource(resource) });

export function useAdminList<T>(
	resource: AdminResource,
	params: SearchParams | AuditLogParams,
) {
	const { isSignedIn } = useSession();
	return useQuery({
		queryKey: qk.admin.list(resource, params),
		queryFn: () => list[resource](params) as Promise<Paged<T>>,
		enabled: isSignedIn,
		placeholderData: keepPreviousData,
	});
}

/** Create when `id` is absent, PATCH (only the changed fields) otherwise. */
export function useAdminSave(resource: AdminResource) {
	return useMutation({
		mutationFn: ({ id, body }: { id?: Id; body: Any }) => {
			if (id !== undefined && id !== null) {
				const fn = update[resource];
				if (!fn) throw new Error(`${resource} cannot be edited`);
				return fn(id, body);
			}
			const fn = create[resource];
			if (!fn) throw new Error(`${resource} cannot be created`);
			return fn(body);
		},
		onSuccess: () => {
			void refresh(resource);
			// The public network screens read the same routes and stops.
			if (["routes", "stops", "patterns"].includes(resource)) {
				void queryClient.invalidateQueries({ queryKey: qk.routes.all });
				void queryClient.invalidateQueries({ queryKey: qk.stops.all });
			}
		},
		meta: { successMessage: "admin.saved" },
	});
}

export function useAdminPublish(resource: AdminResource) {
	return useMutation({
		mutationFn: (id: number) => {
			const fn = publish[resource];
			if (!fn) throw new Error(`${resource} cannot be published`);
			return fn(id, newIdempotencyKey());
		},
		onSuccess: () => {
			void refresh(resource);
			void queryClient.invalidateQueries({ queryKey: qk.routes.all });
			void queryClient.invalidateQueries({ queryKey: qk.alerts.all });
		},
		meta: { successMessage: "admin.published" },
	});
}

export function useEndAlert() {
	return useMutation({
		mutationFn: ({ id, reason }: { id: number; reason: string }) =>
			alertsApi.endAlert(id, reason, newIdempotencyKey()),
		onSuccess: () => {
			void refresh("alerts");
			void queryClient.invalidateQueries({ queryKey: qk.alerts.all });
		},
		meta: { successMessage: "admin.alertEnded" },
	});
}

export function useReplacePatternStops() {
	return useMutation({
		mutationFn: ({
			id,
			body,
		}: {
			id: number;
			body: ReplacePatternStopsRequest;
		}) => networkApi.replacePatternStops(id, body),
		onSuccess: () => refresh("patterns"),
		meta: { successMessage: "admin.saved" },
	});
}

export function useReplaceStopTimes() {
	return useMutation({
		mutationFn: ({ id, body }: { id: number; body: ReplaceStopTimesRequest }) =>
			schedulingApi.replaceStopTimes(id, body),
		onSuccess: () => refresh("tripPlans"),
		meta: { successMessage: "admin.saved" },
	});
}

// ─── Users & roles ──────────────────────────────────────────────────────────

export function useUpdateUserStatus() {
	return useMutation({
		mutationFn: ({ id, body }: { id: string; body: UpdateUserStatusRequest }) =>
			identityApi.updateUserStatus(id, body),
		onSuccess: () => refresh("users"),
		meta: { successMessage: "admin.saved" },
	});
}

export function useUpdateUserRoles() {
	return useMutation({
		mutationFn: ({ id, roleIds }: { id: string; roleIds: string[] }) =>
			identityApi.updateUserRoles(id, { roleIds }),
		onSuccess: () => refresh("users"),
		meta: { successMessage: "admin.saved" },
	});
}

export function useUpdateRolePermissions() {
	return useMutation({
		mutationFn: ({ id, codes }: { id: string; codes: string[] }) =>
			identityApi.updateRolePermissions(id, { permissionCodes: codes }),
		onSuccess: () => refresh("roles"),
		meta: { successMessage: "admin.saved" },
	});
}

// ─── Trips & operations ─────────────────────────────────────────────────────

export function useAdminTrips(params: AdminTripsParams) {
	const { isSignedIn } = useSession();
	return useQuery({
		queryKey: qk.admin.trips(params),
		queryFn: () => operationsApi.adminListTrips(params),
		enabled: isSignedIn,
		placeholderData: keepPreviousData,
		refetchInterval: 30_000,
	});
}

export function useAdminTrip(id: number) {
	const { isSignedIn } = useSession();
	return useQuery({
		queryKey: qk.admin.trip(id),
		queryFn: () => operationsApi.adminGetTrip(id),
		enabled: isSignedIn && !!id,
	});
}

const refreshTrips = () =>
	queryClient.invalidateQueries({ queryKey: qk.admin.resource("trips") });

export function useAssignTrip() {
	return useMutation({
		mutationFn: ({ id, body }: { id: number; body: CreateAssignmentRequest }) =>
			operationsApi.assignTrip(id, body, newIdempotencyKey()),
		onSettled: refreshTrips,
		meta: { successMessage: "admin.assigned" },
	});
}

export function useUnassignTrip() {
	return useMutation({
		mutationFn: (id: number) => operationsApi.unassignTrip(id),
		onSettled: refreshTrips,
		meta: { successMessage: "admin.unassigned" },
	});
}

export function useTripCommand() {
	return useMutation({
		mutationFn: ({ id, body }: { id: number; body: TripCommandRequest }) =>
			operationsApi.sendTripCommand(id, body, newIdempotencyKey()),
		onSettled: refreshTrips,
		meta: { successMessage: "admin.commandSent" },
	});
}

export function useGenerateTrips() {
	return useMutation({
		mutationFn: (serviceDate: string) =>
			schedulingApi.generateTrips({ serviceDate }, newIdempotencyKey()),
		onSettled: refreshTrips,
	});
}

export function useOperationsSnapshot(params: SnapshotParams = {}) {
	const { isSignedIn } = useSession();
	return useQuery({
		queryKey: qk.admin.snapshot(params),
		queryFn: () => operationsApi.getOperationsSnapshot(params),
		enabled: isSignedIn,
		staleTime: 5_000,
		refetchInterval: 15_000,
	});
}

// ─── Reports ────────────────────────────────────────────────────────────────

export function useReport(kind: ReportKind, params: ReportParams) {
	const { isSignedIn } = useSession();
	return useQuery({
		queryKey: qk.admin.report(kind, params),
		queryFn: () => alertsApi.getReport(kind, params),
		enabled: isSignedIn && !!params.fromDate && !!params.toDate,
		staleTime: 5 * 60 * 1000,
	});
}
