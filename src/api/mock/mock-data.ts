import type {
	AuditLog,
	Driver,
	Role,
	RouteDetail,
	RoutePattern,
	ServiceAlert,
	ServiceCalendar,
	Stop,
	TripPlan,
	User,
	Vehicle,
} from "../types";

/**
 * Sample data for the mock backend: three routes in Ho Chi Minh City with
 * their stops, a small fleet, drivers, users and alerts. Shapes follow the
 * API doc exactly; the values are invented.
 */

export const MOCK_USER_ID = "96f2b5ab-58ef-473e-a86d-61ba24d9b811";

const ALL_PERMISSIONS = [
	"transit.read.public",
	"favorites.manage.own",
	"trip.read.assigned",
	"trip.execute.assigned",
	"location.publish.assigned",
	"network.manage",
	"schedule.manage",
	"operations.read.all",
	"assignments.manage",
	"alerts.manage",
	"users.roles.manage",
	"audit.read",
];

export const mockMe: User = {
	id: MOCK_USER_ID,
	displayName: "Nguyễn Văn A",
	email: "demo@example.test",
	emailVerified: true,
	avatarUrl: null,
	status: "Active",
	roles: ["Passenger", "Driver", "Admin"],
	permissions: ALL_PERMISSIONS,
	preferredLanguage: "vi",
	notificationsEnabled: true,
};

export const mockUsers: User[] = [
	mockMe,
	{
		...mockMe,
		id: "2b0c1f5e-9d3a-4e7b-8f21-5a6c7d8e9f01",
		displayName: "Trần Văn B",
		email: "driver.b@example.test",
		roles: ["Driver"],
		permissions: [
			"transit.read.public",
			"trip.read.assigned",
			"trip.execute.assigned",
			"location.publish.assigned",
		],
	},
	{
		...mockMe,
		id: "7d4e2a10-3b5c-4f6d-9e8a-1b2c3d4e5f60",
		displayName: "Lê Thị C",
		email: "passenger.c@example.test",
		roles: ["Passenger"],
		permissions: ["transit.read.public", "favorites.manage.own"],
	},
];

export const mockRoles: Role[] = [
	{
		id: "role-passenger",
		name: "Passenger",
		description: "Public rider",
		permissions: ["transit.read.public", "favorites.manage.own"],
	},
	{
		id: "role-driver",
		name: "Driver",
		description: "Bus driver",
		permissions: [
			"transit.read.public",
			"trip.read.assigned",
			"trip.execute.assigned",
			"location.publish.assigned",
		],
	},
	{
		id: "role-admin",
		name: "Admin",
		description: "Transit system administrator",
		permissions: [
			"network.manage",
			"schedule.manage",
			"operations.read.all",
			"assignments.manage",
			"alerts.manage",
		],
	},
	{
		id: "role-super-admin",
		name: "SuperAdmin",
		description: "Manages users and roles",
		permissions: ALL_PERMISSIONS,
	},
];

// ─── Network ────────────────────────────────────────────────────────────────

const stop = (
	id: number,
	code: string,
	name: string,
	lon: number,
	lat: number,
	address: string | null = null,
): Stop => ({
	id,
	code,
	name,
	address,
	latitude: lat,
	longitude: lon,
	isAccessible: id % 3 !== 0,
	status: "Active",
});

export const mockStops: Stop[] = [
	stop(101, "BEN-THANH", "Bến Thành", 106.6981, 10.7724, "Quận 1"),
	stop(102, "NGUYEN-THAI-HOC", "Nguyễn Thái Học", 106.695, 10.769, "Quận 1"),
	stop(103, "CONG-QUYNH", "Cống Quỳnh", 106.689, 10.765, "Quận 1"),
	stop(104, "NGUYEN-VAN-CU", "Nguyễn Văn Cừ", 106.682, 10.761, "Quận 5"),
	stop(105, "AN-DUONG-VUONG", "An Dương Vương", 106.675, 10.758, "Quận 5"),
	stop(106, "THUAN-KIEU", "Thuận Kiều Plaza", 106.66, 10.753, "Quận 5"),
	stop(107, "CHO-LON", "Bến xe Chợ Lớn", 106.6519, 10.7503, "Quận 6"),
	stop(201, "THAO-CAM-VIEN", "Thảo Cầm Viên", 106.704, 10.78, "Quận 1"),
	stop(202, "HANG-XANH", "Ngã tư Hàng Xanh", 106.715, 10.8, "Bình Thạnh"),
	stop(203, "CAU-SAI-GON", "Cầu Sài Gòn", 106.73, 10.82, "Bình Thạnh"),
	stop(204, "THU-DUC", "Ngã tư Thủ Đức", 106.75, 10.845, "Thủ Đức"),
	stop(205, "DHQG", "Đại học Quốc gia", 106.788, 10.875, "Thủ Đức"),
	stop(301, "LY-THUONG-KIET", "Lý Thường Kiệt", 106.658, 10.77, "Quận 10"),
	stop(302, "BAY-HIEN", "Ngã tư Bảy Hiền", 106.662, 10.79, "Tân Bình"),
	stop(303, "CONG-HOA", "Cộng Hòa", 106.666, 10.81, "Tân Bình"),
	stop(
		304,
		"TAN-SON-NHAT",
		"Sân bay Tân Sơn Nhất",
		106.665,
		10.818,
		"Tân Bình",
	),
];

type RouteSeed = {
	id: number;
	code: string;
	name: string;
	color: string;
	outbound: string;
	inbound: string;
	line: [number, number][];
	stopIds: number[];
};

const ROUTE_SEEDS: RouteSeed[] = [
	{
		id: 1,
		code: "01",
		name: "Bến Thành - Chợ Lớn",
		color: "#2C7BE5",
		outbound: "Chợ Lớn",
		inbound: "Bến Thành",
		line: [
			[106.6981, 10.7724],
			[106.695, 10.769],
			[106.689, 10.765],
			[106.682, 10.761],
			[106.675, 10.758],
			[106.668, 10.7555],
			[106.66, 10.753],
			[106.6519, 10.7503],
		],
		stopIds: [101, 102, 103, 104, 105, 106, 107],
	},
	{
		id: 2,
		code: "19",
		name: "Bến Thành - ĐH Quốc gia",
		color: "#E5532C",
		outbound: "ĐH Quốc gia",
		inbound: "Bến Thành",
		line: [
			[106.6981, 10.7724],
			[106.701, 10.776],
			[106.704, 10.78],
			[106.708, 10.79],
			[106.715, 10.8],
			[106.73, 10.82],
			[106.75, 10.845],
			[106.77, 10.86],
			[106.788, 10.875],
		],
		stopIds: [101, 201, 202, 203, 204, 205],
	},
	{
		id: 3,
		code: "56",
		name: "Chợ Lớn - Tân Sơn Nhất",
		color: "#10B981",
		outbound: "Tân Sơn Nhất",
		inbound: "Chợ Lớn",
		line: [
			[106.6519, 10.7503],
			[106.655, 10.76],
			[106.658, 10.77],
			[106.66, 10.78],
			[106.662, 10.79],
			[106.664, 10.8],
			[106.666, 10.81],
			[106.665, 10.818],
		],
		stopIds: [107, 301, 302, 303, 304],
	},
];

/** Metres between two `[lon, lat]` points. */
export function haversine(a: [number, number], b: [number, number]) {
	const R = 6371000;
	const toRad = (d: number) => (d * Math.PI) / 180;
	const dLat = toRad(b[1] - a[1]);
	const dLon = toRad(b[0] - a[0]);
	const h =
		Math.sin(dLat / 2) ** 2 +
		Math.cos(toRad(a[1])) * Math.cos(toRad(b[1])) * Math.sin(dLon / 2) ** 2;
	return 2 * R * Math.asin(Math.sqrt(h));
}

/** Distance along the line to its vertex nearest the point. */
function distanceAlong(line: [number, number][], point: [number, number]) {
	let nearest = 0;
	let best = Number.POSITIVE_INFINITY;
	line.forEach((p, i) => {
		const d = haversine(p, point);
		if (d < best) {
			best = d;
			nearest = i;
		}
	});
	let total = 0;
	for (let i = 1; i <= nearest; i++) total += haversine(line[i - 1], line[i]);
	return Math.round(total);
}

export function lineLength(line: [number, number][]) {
	let total = 0;
	for (let i = 1; i < line.length; i++)
		total += haversine(line[i - 1], line[i]);
	return total;
}

const stopById = (id: number) => mockStops.find((s) => s.id === id) as Stop;

function buildPattern(
	seed: RouteSeed,
	direction: "Outbound" | "Inbound",
): RoutePattern {
	const line = direction === "Outbound" ? seed.line : [...seed.line].reverse();
	const ids =
		direction === "Outbound" ? seed.stopIds : [...seed.stopIds].reverse();
	return {
		id: seed.id * 10 + (direction === "Outbound" ? 1 : 2),
		routeId: seed.id,
		patternCode: direction.toUpperCase(),
		name: `${direction === "Outbound" ? seed.inbound : seed.outbound} → ${direction === "Outbound" ? seed.outbound : seed.inbound}`,
		direction,
		version: 1,
		status: "Published",
		geometry: { type: "LineString", coordinates: line },
		stops: ids.map((id, i) => {
			const s = stopById(id);
			return {
				stopId: id,
				sequence: i + 1,
				distanceMeters: distanceAlong(line, [s.longitude, s.latitude]),
				stop: s,
			};
		}),
	};
}

export const mockRoutes: RouteDetail[] = ROUTE_SEEDS.map((seed) => ({
	id: seed.id,
	code: seed.code,
	name: seed.name,
	description: `Tuyến ${seed.code}: ${seed.name}`,
	color: seed.color,
	status: "Published",
	patterns: [buildPattern(seed, "Outbound"), buildPattern(seed, "Inbound")],
	activeAlerts: [],
}));

export const headsignFor = (routeId: number, direction: string) => {
	const seed = ROUTE_SEEDS.find((r) => r.id === routeId);
	if (!seed) return "";
	return direction === "Outbound" ? seed.outbound : seed.inbound;
};

// ─── Fleet ──────────────────────────────────────────────────────────────────

export const mockVehicles: Vehicle[] = [201, 202, 203, 204, 205, 206].map(
	(id, i) => ({
		id,
		fleetNumber: `BUS-${id}`,
		publicLabel: `Xe ${id}`,
		plateNumber: `51B-${(12345 + i * 1111).toString()}`,
		capacity: i % 2 ? 80 : 60,
		status: i === 5 ? "Maintenance" : "InService",
	}),
);

export const mockDrivers: Driver[] = [
	{
		userId: MOCK_USER_ID,
		displayName: "Nguyễn Văn A",
		employeeCode: "DRV-001",
		eligibilityStatus: "Active",
		licenseReference: "B2-0001",
		approvedAtUtc: "2026-01-05T02:00:00Z",
	},
	{
		userId: "2b0c1f5e-9d3a-4e7b-8f21-5a6c7d8e9f01",
		displayName: "Trần Văn B",
		employeeCode: "DRV-020",
		eligibilityStatus: "Active",
		licenseReference: null,
		approvedAtUtc: "2026-10-26T04:00:00Z",
	},
	{
		userId: "9a8b7c6d-5e4f-4a3b-2c1d-0e9f8a7b6c5d",
		displayName: "Phạm Văn D",
		employeeCode: "DRV-031",
		eligibilityStatus: "Pending",
		licenseReference: "B2-0031",
		approvedAtUtc: null,
	},
];

// ─── Scheduling ─────────────────────────────────────────────────────────────

export const mockCalendars: ServiceCalendar[] = [
	{
		id: 21,
		name: "Ngày thường",
		startDate: "2026-01-01",
		endDate: "2026-12-31",
		monday: true,
		tuesday: true,
		wednesday: true,
		thursday: true,
		friday: true,
		saturday: false,
		sunday: false,
		exceptions: [{ serviceDate: "2026-09-02", exceptionType: "Removed" }],
		status: "Published",
	},
	{
		id: 22,
		name: "Cuối tuần",
		startDate: "2026-01-01",
		endDate: "2026-12-31",
		monday: false,
		tuesday: false,
		wednesday: false,
		thursday: false,
		friday: false,
		saturday: true,
		sunday: true,
		exceptions: [],
		status: "Draft",
	},
];

export const mockTripPlans: TripPlan[] = mockRoutes.flatMap((route, r) =>
	route.patterns.slice(0, 1).flatMap((pattern) =>
		[6, 7, 8].map((hour, h) => ({
			id: 31 + r * 10 + h,
			routePatternId: pattern.id,
			serviceCalendarId: 21,
			publicHeadsign: headsignFor(route.id, pattern.direction),
			plannedStartSeconds: hour * 3600,
			status: h === 2 ? "Draft" : "Published",
			stopTimes: pattern.stops.map((s, i) => ({
				stopId: s.stopId,
				sequence: s.sequence,
				arrivalSeconds: hour * 3600 + i * 300,
				departureSeconds: hour * 3600 + i * 300 + 30,
			})),
		})),
	),
);

// ─── Alerts & audit ─────────────────────────────────────────────────────────

export const mockAlerts: ServiceAlert[] = [
	{
		id: 701,
		title: "Đóng đường tạm thời",
		body: "Đường Trần Hưng Đạo rào chắn đến 12:00, xe tuyến 01 đi đường vòng.",
		severity: "Warning",
		status: "Published",
		startsAtUtc: "2026-11-01T01:00:00Z",
		endsAtUtc: "2026-12-31T06:00:00Z",
		routeId: 1,
		stopId: null,
		tripId: null,
		publishedAtUtc: "2026-11-01T00:30:00Z",
	},
	{
		id: 702,
		title: "Trạm Cầu Sài Gòn di dời",
		body: "Trạm tạm dời 50m về phía Thủ Đức trong tuần này.",
		severity: "Info",
		status: "Published",
		startsAtUtc: "2026-11-01T01:00:00Z",
		endsAtUtc: null,
		routeId: null,
		stopId: 203,
		tripId: null,
		publishedAtUtc: "2026-11-01T00:30:00Z",
	},
	{
		id: 703,
		title: "Bảo trì hệ thống",
		body: "Bản nháp: bảo trì máy chủ GPS cuối tuần.",
		severity: "Critical",
		status: "Draft",
		startsAtUtc: "2026-11-15T15:00:00Z",
		endsAtUtc: "2026-11-15T18:00:00Z",
		routeId: 2,
		stopId: null,
		tripId: null,
		publishedAtUtc: null,
	},
];

export const mockAuditLogs: AuditLog[] = [
	{
		id: 801,
		actorUserId: MOCK_USER_ID,
		action: "TripAssignment.Created",
		entityType: "TripAssignment",
		entityId: "301",
		occurredAtUtc: "2026-11-08T04:00:00Z",
		correlationId: "req-a172",
		before: null,
		after: { driverUserId: MOCK_USER_ID, vehicleId: 201 },
	},
	{
		id: 802,
		actorUserId: MOCK_USER_ID,
		action: "ServiceAlert.Published",
		entityType: "ServiceAlert",
		entityId: "701",
		occurredAtUtc: "2026-11-01T00:30:00Z",
		correlationId: "req-b311",
		before: { status: "Draft" },
		after: { status: "Published" },
	},
	{
		id: 803,
		actorUserId: null,
		action: "Trip.Generated",
		entityType: "Trip",
		entityId: "2026-11-09",
		occurredAtUtc: "2026-11-09T00:00:00Z",
		correlationId: "job-nightly",
		before: null,
		after: { createdCount: 24 },
	},
];
