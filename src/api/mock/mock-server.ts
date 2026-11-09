import AsyncStorage from "@react-native-async-storage/async-storage";
import dayjs from "dayjs";
import type {
	Arrival,
	Assignment,
	Favorite,
	Incident,
	Paged,
	PublicTrip,
	RouteDetail,
	RoutePattern,
	StopTime,
	Subscription,
	TripDetail,
	TripStatus,
	TripSummary,
	VehiclePosition,
} from "../types";
import {
	haversine,
	headsignFor,
	lineLength,
	MOCK_USER_ID,
	mockAlerts,
	mockMe,
	mockRoutes,
	mockStops,
	mockVehicles,
} from "./mock-data";

/**
 * An in-app stand-in for the .NET backend, used when
 * EXPO_PUBLIC_USE_MOCK_API=true. It answers the same paths with the same
 * shapes as the API doc, keeps changes in memory until the app reloads, and
 * moves buses along their routes in real time so the live map has something
 * to show. Errors come back as problem+json, like the real API.
 */

// ─── Response helpers ───────────────────────────────────────────────────────

const json = (status: number, body: unknown) =>
	new Response(body === undefined ? null : JSON.stringify(body), {
		status,
		headers: { "content-type": "application/json" },
	});

const noContent = () => new Response(null, { status: 204 });

const problem = (status: number, code: string, detail: string) =>
	new Response(JSON.stringify({ status, code, detail }), {
		status,
		headers: { "content-type": "application/problem+json" },
	});

class MockProblem extends Error {
	constructor(
		readonly status: number,
		readonly code: string,
		detail: string,
	) {
		super(detail);
	}
}

const fail = (status: number, code: string, detail: string): never => {
	throw new MockProblem(status, code, detail);
};

/** The bits of URLSearchParams the handlers use (RN's URL support is partial). */
type Query = { get(key: string): string | null };

function parseUrl(raw: string): { path: string; query: Query } {
	const withoutOrigin = raw.replace(/^[a-z]+:\/\/[^/]+/i, "");
	const [path, qs = ""] = withoutOrigin.split("?");
	const values = new Map<string, string>();
	for (const part of qs.split("&")) {
		if (!part) continue;
		const [k, v = ""] = part.split("=");
		values.set(
			decodeURIComponent(k),
			decodeURIComponent(v.replace(/\+/g, " ")),
		);
	}
	return {
		path: path || "/",
		query: { get: (key) => values.get(key) ?? null },
	};
}
// biome-ignore lint/suspicious/noExplicitAny: request bodies are free-form here
type Body = any;

function paginate<T>(items: T[], q: Query): Paged<T> {
	const page = Math.max(1, Number(q.get("page") ?? 1));
	const pageSize = Math.min(100, Math.max(1, Number(q.get("pageSize") ?? 20)));
	const start = (page - 1) * pageSize;
	return {
		items: items.slice(start, start + pageSize),
		pagination: {
			page,
			pageSize,
			totalCount: items.length,
			totalPages: Math.max(1, Math.ceil(items.length / pageSize)),
		},
	};
}

/** `q` matches any string field; `status` matches exactly. */
function search<T extends object>(items: T[], q: Query): T[] {
	const text = q.get("q")?.toLowerCase().trim();
	const status = q.get("status");
	return items.filter((item) => {
		const record = item as Record<string, unknown>;
		if (status && "status" in record && record.status !== status) return false;
		if (!text) return true;
		return Object.values(record).some(
			(v) => typeof v === "string" && v.toLowerCase().includes(text),
		);
	});
}

const nowIso = () => new Date().toISOString();
const today = () => dayjs().format("YYYY-MM-DD");
const nextId = (items: { id: number }[]) =>
	items.reduce((max, i) => Math.max(max, i.id), 0) + 1;

// ─── Session ────────────────────────────────────────────────────────────────

const SESSION_KEY = "mock-api-signed-in";
let signedIn: boolean | null = null;

async function isSignedIn() {
	if (signedIn === null) {
		signedIn =
			(await AsyncStorage.getItem(SESSION_KEY).catch(() => null)) === "1";
	}
	return signedIn;
}

export async function setMockSignedIn(value: boolean) {
	signedIn = value;
	await AsyncStorage.setItem(SESSION_KEY, value ? "1" : "0").catch(() => {});
}

// ─── Live simulation ────────────────────────────────────────────────────────

/** One lap of a route takes this long. */
const LAP_MS = 12 * 60 * 1000;

type SimTrip = {
	tripId: number;
	vehicleId: number;
	routeId: number;
	offset: number;
	freshness: "Live" | "Stale";
};

const SIM_TRIPS: SimTrip[] = [
	{ tripId: 5001, vehicleId: 202, routeId: 1, offset: 0.15, freshness: "Live" },
	{ tripId: 5002, vehicleId: 203, routeId: 2, offset: 0.05, freshness: "Live" },
	{
		tripId: 5003,
		vehicleId: 204,
		routeId: 2,
		offset: 0.55,
		freshness: "Stale",
	},
	{ tripId: 5004, vehicleId: 205, routeId: 3, offset: 0.4, freshness: "Live" },
];

const outbound = (routeId: number) =>
	routes.find((r) => r.id === routeId)?.patterns[0] as RoutePattern;

function fractionOf(sim: SimTrip, at = Date.now()) {
	return (at / LAP_MS + sim.offset) % 1;
}

/** Point and heading at a fraction of the way along a line. */
function along(line: [number, number][], fraction: number) {
	const total = lineLength(line);
	let target = fraction * total;
	for (let i = 1; i < line.length; i++) {
		const seg = haversine(line[i - 1], line[i]);
		if (target <= seg || i === line.length - 1) {
			const t = seg === 0 ? 0 : Math.min(1, target / seg);
			const [x1, y1] = line[i - 1];
			const [x2, y2] = line[i];
			const heading =
				((Math.atan2(x2 - x1, y2 - y1) * 180) / Math.PI + 360) % 360;
			return {
				longitude: x1 + (x2 - x1) * t,
				latitude: y1 + (y2 - y1) * t,
				heading: Math.round(heading),
			};
		}
		target -= seg;
	}
	const [lon, lat] = line[line.length - 1];
	return { longitude: lon, latitude: lat, heading: 0 };
}

function simPosition(sim: SimTrip): VehiclePosition {
	const fraction = fractionOf(sim);
	const p = along(outbound(sim.routeId).geometry.coordinates, fraction);
	const captured =
		sim.freshness === "Stale" ? dayjs().subtract(3, "minute") : dayjs();
	return {
		vehicleId: sim.vehicleId,
		tripId: sim.tripId,
		latitude: p.latitude,
		longitude: p.longitude,
		headingDegrees: p.heading,
		speedKmh: sim.freshness === "Stale" ? 0 : 22 + (sim.vehicleId % 7),
		capturedAtUtc: captured.toISOString(),
		receivedAtUtc: captured.add(1, "second").toISOString(),
		freshness: sim.freshness,
		version: Math.floor(Date.now() / 5000),
	};
}

function stopFraction(pattern: RoutePattern, stopId: number) {
	const s = pattern.stops.find((x) => x.stopId === stopId);
	return s ? s.distanceMeters / lineLength(pattern.geometry.coordinates) : null;
}

function snapshotStopTimes(
	pattern: RoutePattern,
	startSeconds: number,
): StopTime[] {
	const step = LAP_MS / 1000 / Math.max(1, pattern.stops.length - 1);
	return pattern.stops.map((s, i) => ({
		stopId: s.stopId,
		sequence: s.sequence,
		arrivalSeconds: Math.round(startSeconds + i * step),
		departureSeconds: Math.round(startSeconds + i * step + 30),
	}));
}

const secondsOfDay = (d = dayjs()) =>
	d.hour() * 3600 + d.minute() * 60 + d.second();

function simPublicTrip(sim: SimTrip): PublicTrip {
	const pattern = outbound(sim.routeId);
	const fraction = fractionOf(sim);
	const startedSeconds = Math.round(
		secondsOfDay() - fraction * (LAP_MS / 1000),
	);
	const next = pattern.stops.find(
		(s) => (stopFraction(pattern, s.stopId) ?? 0) > fraction,
	);
	const vehicle = vehicles.find((v) => v.id === sim.vehicleId);
	return {
		id: sim.tripId,
		routeId: sim.routeId,
		routePatternId: pattern.id,
		serviceDate: today(),
		publicHeadsign: headsignFor(sim.routeId, "Outbound"),
		status: "InProgress",
		version: 3,
		plannedStartAtUtc: dayjs()
			.startOf("day")
			.add(startedSeconds, "second")
			.toISOString(),
		vehicle: vehicle
			? {
					id: vehicle.id,
					fleetNumber: vehicle.fleetNumber,
					publicLabel: vehicle.publicLabel,
					status: "InService",
				}
			: null,
		nextStopId: next?.stopId ?? null,
		progressPercent: Math.round(fraction * 1000) / 10,
		stopTimesSnapshot: snapshotStopTimes(pattern, startedSeconds),
	};
}

// ─── Mutable state ──────────────────────────────────────────────────────────

const routes: RouteDetail[] = structuredCloneSafe(mockRoutes);
const stops = structuredCloneSafe(mockStops);
const vehicles = structuredCloneSafe(mockVehicles);
const alerts = structuredCloneSafe(mockAlerts);
let me = { ...mockMe };

const favorites: Favorite[] = [
	{
		id: 51,
		type: "Route",
		routeId: 1,
		stopId: null,
		createdAtUtc: "2026-10-26T04:00:00Z",
	},
];
const subscriptions: Subscription[] = [
	{
		id: 61,
		routeId: 1,
		stopId: null,
		subscriptionType: "Delay",
		channel: "InApp",
		isEnabled: true,
		createdAtUtc: "2026-10-26T04:00:00Z",
	},
];
const incidents: Incident[] = [
	{
		id: 901,
		tripId: null,
		vehicleId: 201,
		category: "MechanicalIssue",
		description: "Điều hòa yếu, cần kiểm tra",
		impact: "Low",
		reportedByUserId: MOCK_USER_ID,
		occurredAtUtc: "2026-11-07T04:00:00Z",
	},
];

function structuredCloneSafe<T>(value: T): T {
	return JSON.parse(JSON.stringify(value));
}

const allPatterns = () => routes.flatMap((r) => r.patterns);

/** The signed-in driver's trip on route 01, which the driver screens run. */
const DRIVER_TRIP_ID = 5100;
const driverTrip = {
	status: "Ready" as TripStatus,
	version: 2,
	startedAtUtc: null as string | null,
	endedAtUtc: null as string | null,
	nextStopIndex: 0,
	lastSample: null as {
		latitude: number;
		longitude: number;
		heading: number | null;
	} | null,
	lastSequence: 0,
};

const assignments: Assignment[] = [
	{
		id: 301,
		tripId: DRIVER_TRIP_ID,
		driverUserId: MOCK_USER_ID,
		vehicleId: 201,
		startsAtUtc: dayjs().startOf("hour").toISOString(),
		endsAtUtc: dayjs().startOf("hour").add(2, "hour").toISOString(),
		status: "Accepted",
		assignedAtUtc: dayjs().subtract(1, "day").toISOString(),
	},
	{
		id: 302,
		tripId: 5101,
		driverUserId: MOCK_USER_ID,
		vehicleId: 201,
		startsAtUtc: dayjs().add(1, "day").hour(6).minute(0).toISOString(),
		endsAtUtc: dayjs().add(1, "day").hour(8).minute(0).toISOString(),
		status: "Assigned",
		assignedAtUtc: dayjs().subtract(2, "hour").toISOString(),
	},
];

function driverTripDetail(): TripDetail {
	const pattern = outbound(1);
	const vehicle = vehicles.find((v) => v.id === 201) ?? null;
	const startSeconds = secondsOfDay(dayjs().startOf("hour"));
	const index = Math.min(driverTrip.nextStopIndex, pattern.stops.length);
	return {
		id: DRIVER_TRIP_ID,
		tripPlanId: 31,
		routeId: 1,
		routePatternId: pattern.id,
		serviceDate: today(),
		publicHeadsign: headsignFor(1, "Outbound"),
		status: driverTrip.status,
		version: driverTrip.version,
		plannedStartAtUtc: dayjs().startOf("hour").toISOString(),
		startedAtUtc: driverTrip.startedAtUtc,
		endedAtUtc: driverTrip.endedAtUtc,
		vehicle,
		nextStopId: pattern.stops[index]?.stopId ?? null,
		progressPercent: Math.round((index / pattern.stops.length) * 1000) / 10,
		stopTimesSnapshot: snapshotStopTimes(pattern, startSeconds),
		assignment: assignments[0],
	};
}

function driverVehiclePosition(): VehiclePosition | null {
	if (driverTrip.status !== "InProgress" && driverTrip.status !== "Paused")
		return null;
	const pattern = outbound(1);
	const stopsOnRoute = pattern.stops;
	const target =
		stopsOnRoute[Math.min(driverTrip.nextStopIndex, stopsOnRoute.length - 1)]
			.stop;
	// Real GPS when it is near the route; otherwise sit at the next stop.
	const sample = driverTrip.lastSample;
	const useSample =
		sample &&
		target &&
		haversine(
			[sample.longitude, sample.latitude],
			[target.longitude, target.latitude],
		) < 20_000;
	const pos = useSample
		? sample
		: {
				latitude: target?.latitude ?? 0,
				longitude: target?.longitude ?? 0,
				heading: null,
			};
	return {
		vehicleId: 201,
		tripId: DRIVER_TRIP_ID,
		latitude: pos.latitude,
		longitude: pos.longitude,
		headingDegrees: pos.heading,
		speedKmh: driverTrip.status === "Paused" ? 0 : 18,
		capturedAtUtc: nowIso(),
		receivedAtUtc: nowIso(),
		freshness: "Live",
		version: driverTrip.lastSequence,
	};
}

function allPositions(): VehiclePosition[] {
	const list = SIM_TRIPS.map(simPosition);
	const driver = driverVehiclePosition();
	return driver ? [...list, driver] : list;
}

function arrivalsFor(stopId: number): Arrival[] {
	const now = Date.now();
	const list: Arrival[] = [];
	for (const sim of SIM_TRIPS) {
		const pattern = outbound(sim.routeId);
		const sf = stopFraction(pattern, stopId);
		if (sf === null) continue;
		const vf = fractionOf(sim, now);
		const ahead = sf >= vf ? sf - vf : 1 - vf + sf;
		const predicted = dayjs(now + ahead * LAP_MS);
		const scheduled = predicted.add(((sim.vehicleId % 3) - 1) * 60, "second");
		const stale = sim.freshness === "Stale";
		list.push({
			tripId: sim.tripId,
			stopId,
			scheduledArrivalAtUtc: scheduled.toISOString(),
			predictedArrivalAtUtc: stale ? null : predicted.toISOString(),
			calculatedAtUtc: stale ? null : nowIso(),
			source: stale ? "Schedule" : "GpsEstimate",
			confidence: stale ? null : 0.8,
			status: stale ? "ScheduledOnly" : "Live",
		});
	}
	return list.sort((a, b) =>
		(a.predictedArrivalAtUtc ?? a.scheduledArrivalAtUtc ?? "").localeCompare(
			b.predictedArrivalAtUtc ?? b.scheduledArrivalAtUtc ?? "",
		),
	);
}

function activeAlertsFor(routeId?: number, stopIds: number[] = []) {
	return alerts.filter(
		(a) =>
			a.status === "Published" &&
			(routeId === undefined ||
				a.routeId === routeId ||
				(a.stopId !== null && stopIds.includes(a.stopId))),
	);
}

function routeWithAlerts(route: RouteDetail): RouteDetail {
	const stopIds = route.patterns.flatMap((p) => p.stops.map((s) => s.stopId));
	return { ...route, activeAlerts: activeAlertsFor(route.id, stopIds) };
}

const summaryOf = (r: RouteDetail) => ({
	id: r.id,
	code: r.code,
	name: r.name,
	color: r.color,
	status: r.status,
});

function transition(
	next: TripStatus,
	allowed: TripStatus[],
	expected?: number,
) {
	if (expected !== undefined && expected !== driverTrip.version) {
		fail(409, "VERSION_CONFLICT", "Chuyến đã thay đổi, vui lòng tải lại");
	}
	if (!allowed.includes(driverTrip.status)) {
		fail(
			422,
			"INVALID_TRIP_STATE",
			`Không thể chuyển từ ${driverTrip.status} sang ${next}`,
		);
	}
	const old = driverTrip.status;
	driverTrip.status = next;
	driverTrip.version += 1;
	return {
		tripId: DRIVER_TRIP_ID,
		oldStatus: old,
		status: next,
		version: driverTrip.version,
		eventSequence: driverTrip.version + 1,
		occurredAtUtc: nowIso(),
	};
}

// ─── Routes table ───────────────────────────────────────────────────────────

type Handler = (
	params: string[],
	query: Query,
	body: Body,
) => Response | Promise<Response>;
type MockRoute = {
	method: string;
	pattern: RegExp;
	handler: Handler;
	auth: boolean;
};

function route(
	method: string,
	path: string,
	handler: Handler,
	auth?: boolean,
): MockRoute {
	return {
		method,
		pattern: new RegExp(`^${path}$`),
		handler,
		// Everything but the public reads needs a session.
		auth:
			auth ??
			!(
				method === "GET" && /^\/api\/v1\/(routes|stops|trips|alerts)/.test(path)
			),
	};
}

const ROUTES: MockRoute[] = [
	// Identity
	route("GET", "/auth/csrf", () => json(200, { token: "mock-csrf-token" })),
	route("POST", "/auth/logout", () => noContent(), false),
	route("GET", "/api/v1/me", () => json(200, me)),
	route("PATCH", "/api/v1/me", (_, __, body) => {
		me = { ...me, ...body };
		return json(200, me);
	}),

	// Network (public)
	route("GET", "/api/v1/routes", (_, q) =>
		json(
			200,
			paginate(
				search(
					routes.filter((r) => r.status === "Published"),
					q,
				).map(summaryOf),
				q,
			),
		),
	),
	route("GET", "/api/v1/routes/(\\d+)", ([id]) => {
		const r = routes.find(
			(x) => x.id === Number(id) && x.status === "Published",
		);
		return r
			? json(200, routeWithAlerts(r))
			: problem(404, "ROUTE_NOT_FOUND", "Không tìm thấy tuyến");
	}),
	route("GET", "/api/v1/stops", (_, q) => {
		let list = search(stops, q);
		const lat = Number(q.get("lat"));
		const lon = Number(q.get("lon"));
		if (q.get("lat") && q.get("lon")) {
			const radius = Number(q.get("radiusMeters") ?? 1500);
			list = list
				.map((s) => ({
					s,
					d: haversine([lon, lat], [s.longitude, s.latitude]),
				}))
				.filter((x) => x.d <= radius)
				.sort((a, b) => a.d - b.d)
				.map((x) => x.s);
		}
		return json(200, paginate(list, q));
	}),
	route("GET", "/api/v1/stops/(\\d+)", ([id]) => {
		const s = stops.find((x) => x.id === Number(id));
		return s
			? json(200, s)
			: problem(404, "STOP_NOT_FOUND", "Không tìm thấy trạm");
	}),
	route("GET", "/api/v1/routes/(\\d+)/timetable", ([id], q) => {
		const routeId = Number(id);
		const r = routes.find((x) => x.id === routeId);
		if (!r) return problem(404, "ROUTE_NOT_FOUND", "Không tìm thấy tuyến");
		const serviceDate = q.get("serviceDate") ?? today();
		const departures = r.patterns.flatMap((p) =>
			Array.from({ length: (22 - 5) * 4 }, (_, i) => ({
				tripPlanId: 1000 + p.id * 100 + i,
				patternId: p.id,
				headsign: headsignFor(routeId, p.direction),
				departureSeconds:
					5 * 3600 + i * 15 * 60 + (p.direction === "Inbound" ? 420 : 0),
				serviceDate,
			})),
		);
		departures.sort((a, b) => a.departureSeconds - b.departureSeconds);
		return json(200, { routeId, serviceDate, departures });
	}),

	// Tracking (public)
	route("GET", "/api/v1/routes/(\\d+)/vehicles", ([id]) =>
		json(200, {
			routeId: Number(id),
			snapshotAtUtc: nowIso(),
			vehicles: allPositions().filter((v) =>
				v.tripId === DRIVER_TRIP_ID
					? Number(id) === 1
					: SIM_TRIPS.find((s) => s.tripId === v.tripId)?.routeId ===
						Number(id),
			),
		}),
	),
	route("GET", "/api/v1/stops/(\\d+)/arrivals", ([id]) =>
		json(200, {
			stopId: Number(id),
			snapshotAtUtc: nowIso(),
			arrivals: arrivalsFor(Number(id)),
		}),
	),
	route("GET", "/api/v1/trips/(\\d+)", ([id]) => {
		const tripId = Number(id);
		if (tripId === DRIVER_TRIP_ID) {
			const { assignment: _a, ...rest } = driverTripDetail();
			return json(200, rest);
		}
		const sim = SIM_TRIPS.find((s) => s.tripId === tripId);
		return sim
			? json(200, simPublicTrip(sim))
			: problem(404, "TRIP_NOT_FOUND", "Không tìm thấy chuyến");
	}),
	route("GET", "/api/v1/alerts", (_, q) => {
		const routeId = q.get("routeId");
		const list = alerts.filter(
			(a) =>
				a.status === "Published" && (!routeId || a.routeId === Number(routeId)),
		);
		return json(200, paginate(list, q));
	}),

	// Passenger
	route("GET", "/api/v1/me/favorites", (_, q) =>
		json(200, paginate(favorites, q)),
	),
	route("POST", "/api/v1/me/favorites", (_, __, body) => {
		const dup = favorites.find(
			(f) =>
				(body.routeId && f.routeId === body.routeId) ||
				(body.stopId && f.stopId === body.stopId),
		);
		if (dup)
			return problem(409, "FAVORITE_EXISTS", "Đã có trong danh sách yêu thích");
		const fav: Favorite = {
			id: nextId(favorites),
			type: body.type,
			routeId: body.routeId ?? null,
			stopId: body.stopId ?? null,
			createdAtUtc: nowIso(),
		};
		favorites.push(fav);
		return json(201, fav);
	}),
	route("DELETE", "/api/v1/me/favorites/(\\d+)", ([id]) => {
		const i = favorites.findIndex((f) => f.id === Number(id));
		if (i >= 0) favorites.splice(i, 1);
		return noContent();
	}),
	route("GET", "/api/v1/me/subscriptions", (_, q) =>
		json(200, paginate(subscriptions, q)),
	),
	route("POST", "/api/v1/me/subscriptions", (_, __, body) => {
		const sub: Subscription = {
			id: nextId(subscriptions),
			routeId: body.routeId ?? null,
			stopId: body.stopId ?? null,
			subscriptionType: body.subscriptionType,
			channel: body.channel,
			isEnabled: body.isEnabled,
			createdAtUtc: nowIso(),
		};
		subscriptions.push(sub);
		return json(201, sub);
	}),
	route("PUT", "/api/v1/me/subscriptions/(\\d+)", ([id], _, body) => {
		const sub = subscriptions.find((s) => s.id === Number(id));
		if (!sub) return problem(404, "NOT_FOUND", "Không tìm thấy");
		Object.assign(sub, body);
		return json(200, sub);
	}),
	route("DELETE", "/api/v1/me/subscriptions/(\\d+)", ([id]) => {
		const i = subscriptions.findIndex((s) => s.id === Number(id));
		if (i >= 0) subscriptions.splice(i, 1);
		return noContent();
	}),

	// Driver
	route("GET", "/api/v1/driver/assignments", (_, q) =>
		json(200, paginate(assignments, q)),
	),
	route("POST", "/api/v1/driver/assignments/(\\d+)/accept", ([id]) => {
		const a = assignments.find((x) => x.id === Number(id));
		if (!a)
			return problem(404, "ASSIGNMENT_NOT_FOUND", "Không tìm thấy phân công");
		a.status = "Accepted";
		return json(200, a);
	}),
	route("GET", "/api/v1/driver/trips/current", () =>
		driverTrip.status === "Completed" || driverTrip.status === "Cancelled"
			? problem(404, "NO_CURRENT_TRIP", "Không có chuyến hiện tại")
			: json(200, driverTripDetail()),
	),
	route("POST", "/api/v1/driver/trips/(\\d+)/start", (_, __, body) => {
		const t = transition("InProgress", ["Ready"], body?.expectedVersion);
		driverTrip.startedAtUtc = nowIso();
		return json(200, t);
	}),
	route("POST", "/api/v1/driver/trips/(\\d+)/pause", (_, __, body) => {
		if (!body?.reason) fail(400, "REASON_REQUIRED", "Cần nhập lý do tạm dừng");
		return json(
			200,
			transition("Paused", ["InProgress"], body?.expectedVersion),
		);
	}),
	route("POST", "/api/v1/driver/trips/(\\d+)/resume", (_, __, body) =>
		json(200, transition("InProgress", ["Paused"], body?.expectedVersion)),
	),
	route("POST", "/api/v1/driver/trips/(\\d+)/complete", (_, __, body) => {
		const t = transition(
			"Completed",
			["InProgress", "Paused"],
			body?.expectedVersion,
		);
		driverTrip.endedAtUtc = nowIso();
		// The next shift: reset after a moment so the demo can run again.
		setTimeout(() => {
			Object.assign(driverTrip, {
				status: "Ready",
				startedAtUtc: null,
				endedAtUtc: null,
				nextStopIndex: 0,
			});
		}, 60_000);
		return json(200, t);
	}),
	...(["arrive", "skip"] as const).map((kind) =>
		route(
			"POST",
			`/api/v1/driver/trips/(\\d+)/stops/${kind}`,
			(_, __, body) => {
				if (driverTrip.status !== "InProgress") {
					fail(
						422,
						"TRIP_NOT_IN_PROGRESS",
						"Chuyến chưa bắt đầu hoặc đang tạm dừng",
					);
				}
				if (body.expectedVersion !== driverTrip.version) {
					fail(409, "VERSION_CONFLICT", "Chuyến đã thay đổi, vui lòng tải lại");
				}
				const expected = outbound(1).stops[driverTrip.nextStopIndex];
				if (!expected || expected.stopId !== body.stopId) {
					fail(422, "STOP_OUT_OF_ORDER", "Sai thứ tự trạm");
				}
				if (kind === "skip" && !body.reason) {
					fail(400, "REASON_REQUIRED", "Bỏ trạm phải có lý do");
				}
				driverTrip.nextStopIndex += 1;
				driverTrip.version += 1;
				return json(200, {
					tripId: DRIVER_TRIP_ID,
					eventType: kind === "arrive" ? "StopArrive" : "StopSkip",
					stopId: body.stopId,
					stopSequence: body.stopSequence,
					tripVersion: driverTrip.version,
					eventSequence: driverTrip.version + 4,
					occurredAtUtc: nowIso(),
				});
			},
		),
	),
	route("POST", "/api/v1/driver/trips/(\\d+)/locations", ([id], _, body) => {
		if (body.sequence <= driverTrip.lastSequence) {
			fail(422, "SEQUENCE_NOT_INCREASING", "Sequence không tăng");
		}
		driverTrip.lastSequence = body.sequence;
		driverTrip.lastSample = {
			latitude: body.latitude,
			longitude: body.longitude,
			heading: body.headingDegrees,
		};
		return json(200, {
			accepted: true,
			vehicleId: 201,
			tripId: Number(id),
			sequence: body.sequence,
			version: body.sequence,
			receivedAtUtc: nowIso(),
			isUsableForEta: (body.accuracyMeters ?? 0) < 50,
		});
	}),
	route("GET", "/api/v1/driver/incidents", (_, q) =>
		json(200, paginate([...incidents].reverse(), q)),
	),
	route("POST", "/api/v1/driver/incidents", (_, __, body) => {
		const incident: Incident = {
			id: nextId(incidents),
			tripId: body.tripId ?? null,
			vehicleId: body.tripId ? 201 : null,
			category: body.category,
			description: body.description,
			impact: body.impact,
			reportedByUserId: MOCK_USER_ID,
			occurredAtUtc: nowIso(),
		};
		incidents.push(incident);
		return json(201, incident);
	}),
	route("GET", "/api/v1/driver/trips/history", (_, q) => {
		const history: TripSummary[] = Array.from({ length: 12 }, (_, i) => {
			const day = dayjs().subtract(i + 1, "day");
			return {
				id: 4000 + i,
				tripPlanId: 31,
				routeId: 1 + (i % 3),
				routePatternId: (1 + (i % 3)) * 10 + 1,
				serviceDate: day.format("YYYY-MM-DD"),
				publicHeadsign: headsignFor(1 + (i % 3), "Outbound"),
				status: i === 3 ? "Cancelled" : "Completed",
				plannedStartAtUtc: day.hour(7).minute(0).toISOString(),
				version: 6,
				vehicle: vehicles[0],
			};
		});
		return json(200, paginate(history, q));
	}),
];

// ─── Entry ──────────────────────────────────────────────────────────────────

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Drop-in for `fetch`, answering from the tables above. */
export const mockFetch: typeof fetch = async (input, init) => {
	const { path, query } = parseUrl(
		typeof input === "string" ? input : input.toString(),
	);
	const method = (init?.method ?? "GET").toUpperCase();
	await delay(120 + Math.random() * 200);

	const match = ROUTES.map((r) => ({
		r,
		m: r.method === method ? r.pattern.exec(path) : null,
	})).find((x) => x.m);
	if (!match?.m) {
		return problem(404, "MOCK_NOT_FOUND", `No mock for ${method} ${path}`);
	}
	if (match.r.auth && !(await isSignedIn())) {
		return problem(401, "UNAUTHENTICATED", "Chưa đăng nhập");
	}
	try {
		const body =
			typeof init?.body === "string" && init.body
				? JSON.parse(init.body)
				: undefined;
		return await match.r.handler(match.m.slice(1), query, body);
	} catch (error) {
		if (error instanceof MockProblem)
			return problem(error.status, error.code, error.message);
		return problem(500, "MOCK_ERROR", String(error));
	}
};
