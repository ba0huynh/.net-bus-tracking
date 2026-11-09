import {
	Bell,
	BusFront,
	CalendarDays,
	Clock,
	History,
	IdCard,
	KeyRound,
	type LucideIcon,
	MapPin,
	Route,
	Spline,
	Users,
} from "lucide-react-native";
import type { AdminResource } from "@/api/queries/admin.queries";
import type {
	AuditLog,
	Driver,
	Role,
	RoutePattern,
	RouteSummary,
	ServiceAlert,
	ServiceCalendar,
	Stop,
	TripPlan,
	User,
	Vehicle,
} from "@/api/types";
import { formatDateTime, formatServiceSeconds } from "@/common/format/time";
import { Permissions } from "@/features/auth/permissions";

/**
 * Field types the generic admin form knows how to edit and convert:
 * - number: numeric text → number
 * - json: JSON text → value (geometry, exception lists)
 * - datetime: "YYYY-MM-DD HH:mm" local → UTC ISO
 * - time: "HH:mm" → seconds since the start of the service day
 */
export type FieldType =
	| "text"
	| "textarea"
	| "number"
	| "boolean"
	| "color"
	| "select"
	| "date"
	| "datetime"
	| "time"
	| "json";

export type FieldDef = {
	key: string;
	/** i18n key */
	label: string;
	type: FieldType;
	options?: { value: string; label: string }[];
	required?: boolean;
	/** Only sent when creating (e.g. the route a pattern belongs to). */
	createOnly?: boolean;
	placeholder?: string;
	/** Fills an empty create form. */
	initial?: unknown;
};

// biome-ignore lint/suspicious/noExplicitAny: a table over many resource types
type Item = any;

export type ResourceConfig = {
	resource: AdminResource;
	title: string;
	description: string;
	Icon: LucideIcon;
	/** Any one of these lets the user open the list. */
	permissions: string[];
	idOf: (item: Item) => number | string;
	titleOf: (item: Item) => string;
	subtitleOf?: (item: Item) => string;
	statusOf?: (item: Item) => string | undefined;
	statusFilters?: string[];
	/** Empty: read-only resource. */
	fields: FieldDef[];
};

const opts = (values: string[]) => values.map((v) => ({ value: v, label: v }));
const PUBLISH = ["Draft", "Published"];

export const RESOURCES: Record<AdminResource, ResourceConfig> = {
	routes: {
		resource: "routes",
		title: "admin.resources.routes",
		description: "admin.resources.routesHint",
		Icon: Route,
		permissions: [Permissions.NetworkManage],
		idOf: (r: RouteSummary) => r.id,
		titleOf: (r: RouteSummary) => `${r.code} · ${r.name}`,
		statusOf: (r: RouteSummary) => r.status,
		statusFilters: PUBLISH,
		fields: [
			{ key: "code", label: "fields.code", type: "text", required: true },
			{ key: "name", label: "fields.name", type: "text", required: true },
			{ key: "description", label: "fields.description", type: "textarea" },
			{
				key: "color",
				label: "fields.color",
				type: "color",
				initial: "#2C7BE5",
			},
		],
	},
	stops: {
		resource: "stops",
		title: "admin.resources.stops",
		description: "admin.resources.stopsHint",
		Icon: MapPin,
		permissions: [Permissions.NetworkManage],
		idOf: (s: Stop) => s.id,
		titleOf: (s: Stop) => s.name,
		subtitleOf: (s: Stop) =>
			`${s.code} · ${s.latitude.toFixed(5)}, ${s.longitude.toFixed(5)}`,
		statusOf: (s: Stop) => s.status,
		statusFilters: ["Active", "Inactive"],
		fields: [
			{ key: "code", label: "fields.code", type: "text", required: true },
			{ key: "name", label: "fields.name", type: "text", required: true },
			{ key: "address", label: "fields.address", type: "text" },
			{
				key: "latitude",
				label: "fields.latitude",
				type: "number",
				required: true,
			},
			{
				key: "longitude",
				label: "fields.longitude",
				type: "number",
				required: true,
			},
			{
				key: "isAccessible",
				label: "fields.isAccessible",
				type: "boolean",
				initial: true,
			},
			{
				key: "status",
				label: "fields.status",
				type: "select",
				options: opts(["Active", "Inactive"]),
				initial: "Active",
			},
		],
	},
	patterns: {
		resource: "patterns",
		title: "admin.resources.patterns",
		description: "admin.resources.patternsHint",
		Icon: Spline,
		permissions: [Permissions.NetworkManage],
		idOf: (p: RoutePattern) => p.id,
		titleOf: (p: RoutePattern) => p.name,
		subtitleOf: (p: RoutePattern) =>
			`#${p.routeId} · ${p.patternCode} · v${p.version} · ${p.stops.length} stops`,
		statusOf: (p: RoutePattern) => p.status,
		statusFilters: PUBLISH,
		fields: [
			{
				key: "routeId",
				label: "fields.routeId",
				type: "number",
				required: true,
				createOnly: true,
			},
			{
				key: "patternCode",
				label: "fields.patternCode",
				type: "text",
				required: true,
			},
			{ key: "name", label: "fields.name", type: "text", required: true },
			{
				key: "direction",
				label: "fields.direction",
				type: "select",
				options: opts(["Outbound", "Inbound"]),
				initial: "Outbound",
			},
			{
				key: "geometry",
				label: "fields.geometry",
				type: "json",
				initial: { type: "LineString", coordinates: [] },
			},
		],
	},
	calendars: {
		resource: "calendars",
		title: "admin.resources.calendars",
		description: "admin.resources.calendarsHint",
		Icon: CalendarDays,
		permissions: [Permissions.ScheduleManage],
		idOf: (c: ServiceCalendar) => c.id,
		titleOf: (c: ServiceCalendar) => c.name,
		subtitleOf: (c: ServiceCalendar) => `${c.startDate} → ${c.endDate}`,
		statusOf: (c: ServiceCalendar) => c.status,
		statusFilters: PUBLISH,
		fields: [
			{ key: "name", label: "fields.name", type: "text", required: true },
			{
				key: "startDate",
				label: "fields.startDate",
				type: "date",
				required: true,
			},
			{ key: "endDate", label: "fields.endDate", type: "date", required: true },
			...(
				[
					"monday",
					"tuesday",
					"wednesday",
					"thursday",
					"friday",
					"saturday",
					"sunday",
				] as const
			).map(
				(d, i): FieldDef => ({
					key: d,
					label: `weekdays.${d}`,
					type: "boolean",
					initial: i < 5,
				}),
			),
			{
				key: "exceptions",
				label: "fields.exceptions",
				type: "json",
				initial: [],
			},
			{
				key: "status",
				label: "fields.status",
				type: "select",
				options: opts(["Draft"]),
				initial: "Draft",
				createOnly: true,
			},
		],
	},
	tripPlans: {
		resource: "tripPlans",
		title: "admin.resources.tripPlans",
		description: "admin.resources.tripPlansHint",
		Icon: Clock,
		permissions: [Permissions.ScheduleManage],
		idOf: (p: TripPlan) => p.id,
		titleOf: (p: TripPlan) =>
			`${formatServiceSeconds(p.plannedStartSeconds)} · ${p.publicHeadsign}`,
		subtitleOf: (p: TripPlan) =>
			`pattern #${p.routePatternId} · calendar #${p.serviceCalendarId} · ${p.stopTimes.length} stops`,
		statusOf: (p: TripPlan) => p.status,
		statusFilters: PUBLISH,
		fields: [
			{
				key: "routePatternId",
				label: "fields.routePatternId",
				type: "number",
				required: true,
			},
			{
				key: "serviceCalendarId",
				label: "fields.serviceCalendarId",
				type: "number",
				required: true,
			},
			{
				key: "publicHeadsign",
				label: "fields.headsign",
				type: "text",
				required: true,
			},
			{
				key: "plannedStartSeconds",
				label: "fields.plannedStart",
				type: "time",
				required: true,
				placeholder: "08:00",
			},
		],
	},
	vehicles: {
		resource: "vehicles",
		title: "admin.resources.vehicles",
		description: "admin.resources.vehiclesHint",
		Icon: BusFront,
		permissions: [Permissions.OperationsReadAll],
		idOf: (v: Vehicle) => v.id,
		titleOf: (v: Vehicle) => `${v.fleetNumber} · ${v.publicLabel}`,
		subtitleOf: (v: Vehicle) => `${v.plateNumber ?? "—"} · ${v.capacity}`,
		statusOf: (v: Vehicle) => v.status,
		statusFilters: ["Available", "InService", "Maintenance", "Retired"],
		fields: [
			{
				key: "fleetNumber",
				label: "fields.fleetNumber",
				type: "text",
				required: true,
			},
			{
				key: "publicLabel",
				label: "fields.publicLabel",
				type: "text",
				required: true,
			},
			{ key: "plateNumber", label: "fields.plateNumber", type: "text" },
			{
				key: "capacity",
				label: "fields.capacity",
				type: "number",
				initial: 60,
			},
			{
				key: "status",
				label: "fields.status",
				type: "select",
				options: opts(["Available", "InService", "Maintenance", "Retired"]),
				initial: "Available",
			},
		],
	},
	drivers: {
		resource: "drivers",
		title: "admin.resources.drivers",
		description: "admin.resources.driversHint",
		Icon: IdCard,
		permissions: [Permissions.OperationsReadAll],
		idOf: (d: Driver) => d.userId,
		titleOf: (d: Driver) => `${d.displayName} · ${d.employeeCode}`,
		subtitleOf: (d: Driver) =>
			d.approvedAtUtc
				? formatDateTime(d.approvedAtUtc)
				: (d.licenseReference ?? ""),
		statusOf: (d: Driver) => d.eligibilityStatus,
		statusFilters: ["Pending", "Active", "Suspended"],
		fields: [
			{
				key: "userId",
				label: "fields.userId",
				type: "text",
				required: true,
				createOnly: true,
			},
			{
				key: "employeeCode",
				label: "fields.employeeCode",
				type: "text",
				required: true,
			},
			{
				key: "eligibilityStatus",
				label: "fields.eligibility",
				type: "select",
				options: opts(["Pending", "Active", "Suspended"]),
				initial: "Pending",
			},
			{
				key: "licenseReference",
				label: "fields.licenseReference",
				type: "text",
			},
		],
	},
	alerts: {
		resource: "alerts",
		title: "admin.resources.alerts",
		description: "admin.resources.alertsHint",
		Icon: Bell,
		permissions: [Permissions.AlertsManage],
		idOf: (a: ServiceAlert) => a.id,
		titleOf: (a: ServiceAlert) => a.title,
		subtitleOf: (a: ServiceAlert) =>
			`${a.severity} · ${formatDateTime(a.startsAtUtc)}${a.routeId ? ` · route #${a.routeId}` : ""}${a.stopId ? ` · stop #${a.stopId}` : ""}`,
		statusOf: (a: ServiceAlert) => a.status,
		statusFilters: ["Draft", "Published", "Ended"],
		fields: [
			{ key: "title", label: "fields.title", type: "text", required: true },
			{ key: "body", label: "fields.body", type: "textarea", required: true },
			{
				key: "severity",
				label: "fields.severity",
				type: "select",
				options: opts(["Info", "Warning", "Critical"]),
				initial: "Warning",
			},
			{
				key: "startsAtUtc",
				label: "fields.startsAt",
				type: "datetime",
				required: true,
			},
			{ key: "endsAtUtc", label: "fields.endsAt", type: "datetime" },
			{ key: "routeId", label: "fields.routeId", type: "number" },
			{ key: "stopId", label: "fields.stopId", type: "number" },
			{ key: "tripId", label: "fields.tripId", type: "number" },
		],
	},
	users: {
		resource: "users",
		title: "admin.resources.users",
		description: "admin.resources.usersHint",
		Icon: Users,
		permissions: [Permissions.UsersRolesManage],
		idOf: (u: User) => u.id,
		titleOf: (u: User) => u.displayName,
		subtitleOf: (u: User) => `${u.email} · ${u.roles.join(", ")}`,
		statusOf: (u: User) => u.status,
		statusFilters: ["Active", "Disabled"],
		fields: [],
	},
	roles: {
		resource: "roles",
		title: "admin.resources.roles",
		description: "admin.resources.rolesHint",
		Icon: KeyRound,
		permissions: [Permissions.UsersRolesManage],
		idOf: (r: Role) => r.id,
		titleOf: (r: Role) => r.name,
		subtitleOf: (r: Role) =>
			`${r.description ?? ""} · ${r.permissions.length} permissions`,
		fields: [],
	},
	auditLogs: {
		resource: "auditLogs",
		title: "admin.resources.auditLogs",
		description: "admin.resources.auditLogsHint",
		Icon: History,
		permissions: [Permissions.AuditRead],
		idOf: (l: AuditLog) => l.id,
		titleOf: (l: AuditLog) => l.action,
		subtitleOf: (l: AuditLog) =>
			`${l.entityType} #${l.entityId} · ${formatDateTime(l.occurredAtUtc)}${l.correlationId ? ` · ${l.correlationId}` : ""}`,
		fields: [],
	},
};

/** The order of the Manage menu, grouped like the API modules. */
export const MANAGE_GROUPS: { title: string; resources: AdminResource[] }[] = [
	{ title: "admin.groups.network", resources: ["routes", "stops", "patterns"] },
	{ title: "admin.groups.schedule", resources: ["calendars", "tripPlans"] },
	{ title: "admin.groups.fleet", resources: ["vehicles", "drivers"] },
	{ title: "admin.groups.alerts", resources: ["alerts"] },
	{ title: "admin.groups.access", resources: ["users", "roles", "auditLogs"] },
];
