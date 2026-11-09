import {
	type HubConnection,
	HubConnectionBuilder,
	HubConnectionState,
	LogLevel,
} from "@microsoft/signalr";
import { useEffect } from "react";
import env from "@/../env";
import { qk } from "@/api/query-keys";
import type {
	ArrivalPredictionsUpdatedEvent,
	HubEnvelope,
	LocationSample,
	OperationsSnapshot,
	RouteVehicles,
	ServiceAlertChangedEvent,
	StopArrivals,
	TripStatusChangedEvent,
	VehicleLocationUpdatedEvent,
} from "@/api/types";
import { queryClient } from "@/features/query/query-client";

/**
 * The SignalR hub at /hubs/tracking (cookie session, like REST).
 *
 * Server events are written straight into the TanStack Query cache, so every
 * screen reading the same query sees the bus move without a refetch. REST
 * polling stays on underneath as the fallback, and after a reconnect the doc
 * says to subscribe again and re-read the REST snapshot — both done here.
 *
 * Off with the mock API: the mock moves its buses through REST polling.
 */

const HUB_PATH = "/hubs/tracking";

/** Server events arrive wrapped in an envelope; accept a bare payload too. */
function unwrap<T>(message: HubEnvelope<T> | T): T {
	if (message && typeof message === "object" && "payload" in message) {
		return (message as HubEnvelope<T>).payload;
	}
	return message as T;
}

function applyVehicleLocation(e: VehicleLocationUpdatedEvent) {
	let known = false;
	const patch = <V extends { vehicleId: number }>(vehicles: V[]) =>
		vehicles.map((v) => {
			if (v.vehicleId !== e.vehicleId) return v;
			known = true;
			return {
				...v,
				tripId: e.tripId,
				latitude: e.latitude,
				longitude: e.longitude,
				headingDegrees: e.headingDegrees,
				capturedAtUtc: e.capturedAtUtc,
				freshness: e.freshness,
			};
		});

	queryClient.setQueriesData<RouteVehicles>(
		{ queryKey: ["routes", "vehicles"] },
		(old) => (old ? { ...old, vehicles: patch(old.vehicles) } : old),
	);
	queryClient.setQueriesData<OperationsSnapshot>(
		{ queryKey: ["admin", "snapshot"] },
		(old) => (old ? { ...old, vehicles: patch(old.vehicles) } : old),
	);
	// The event does not name the route: a bus not yet on screen is picked up
	// by re-reading the routes this device listens to.
	if (!known) {
		for (const routeId of routeRefs.keys()) {
			void queryClient.invalidateQueries({
				queryKey: qk.routes.vehicles(routeId),
			});
		}
	}
}

function applyPredictions(e: ArrivalPredictionsUpdatedEvent) {
	for (const p of e.predictions) {
		queryClient.setQueryData<StopArrivals>(
			qk.stops.arrivals(p.stopId),
			(old) =>
				old
					? {
							...old,
							arrivals: old.arrivals.map((a) =>
								a.tripId === e.tripId
									? {
											...a,
											predictedArrivalAtUtc: p.predictedArrivalAtUtc,
											calculatedAtUtc: e.generatedAtUtc,
											status: p.status,
										}
									: a,
							),
						}
					: old,
		);
	}
}

function applyTripStatus(e: TripStatusChangedEvent) {
	void queryClient.invalidateQueries({ queryKey: qk.trips.public(e.tripId) });
	void queryClient.invalidateQueries({ queryKey: qk.driver.current });
	void queryClient.invalidateQueries({ queryKey: qk.admin.resource("trips") });
	void queryClient.invalidateQueries({ queryKey: ["routes", "vehicles"] });
}

function applyAlert(e: ServiceAlertChangedEvent) {
	void queryClient.invalidateQueries({ queryKey: qk.alerts.all });
	void queryClient.invalidateQueries({ queryKey: qk.admin.resource("alerts") });
	if (e.routeId) {
		void queryClient.invalidateQueries({
			queryKey: qk.routes.detail(e.routeId),
		});
	}
}

// ─── Connection ─────────────────────────────────────────────────────────────

let connection: HubConnection | null = null;
let starting: Promise<void> | null = null;
/** How many screens listen to each route / trip. */
const routeRefs = new Map<number, number>();
const tripRefs = new Map<number, number>();

function build(): HubConnection {
	const hub = new HubConnectionBuilder()
		.withUrl(`${env.API_URL}${HUB_PATH}`, { withCredentials: true })
		.withAutomaticReconnect([0, 2000, 5000, 10000, 30000])
		.configureLogging(__DEV__ ? LogLevel.Warning : LogLevel.Error)
		.build();

	hub.on("VehicleLocationUpdated", (m) => applyVehicleLocation(unwrap(m)));
	hub.on("ArrivalPredictionsUpdated", (m) => applyPredictions(unwrap(m)));
	hub.on("TripStatusChanged", (m) => applyTripStatus(unwrap(m)));
	hub.on("ServiceAlertChanged", (m) => applyAlert(unwrap(m)));

	hub.onreconnected(() => {
		void resubscribeAll();
		// Whatever was missed while offline: read the REST snapshot again.
		void queryClient.invalidateQueries({ queryKey: ["routes", "vehicles"] });
		void queryClient.invalidateQueries({ queryKey: ["stops", "arrivals"] });
		void queryClient.invalidateQueries({ queryKey: ["admin", "snapshot"] });
	});
	return hub;
}

async function ensureStarted(): Promise<HubConnection | null> {
	if (env.USE_MOCK_API || !env.API_URL) return null;
	connection ??= build();
	if (connection.state === HubConnectionState.Connected) return connection;
	if (connection.state === HubConnectionState.Disconnected) {
		starting ??= connection
			.start()
			.then(resubscribeAll)
			.catch((error) => {
				// Polling keeps the screens current; try the hub again next time.
				if (__DEV__) console.warn("[tracking-hub] start failed", error);
			})
			.finally(() => {
				starting = null;
			});
	}
	await starting;
	// Read again: `start()` changed it while we waited.
	const hub = connection as HubConnection;
	return hub.state === HubConnectionState.Connected ? hub : null;
}

async function invoke(method: string, arg: unknown) {
	const hub = await ensureStarted();
	if (!hub) return;
	try {
		await hub.invoke(method, arg);
	} catch (error) {
		if (__DEV__) console.warn(`[tracking-hub] ${method} failed`, error);
	}
}

async function resubscribeAll() {
	if (connection?.state !== HubConnectionState.Connected) return;
	await Promise.all([
		...[...routeRefs.keys()].map((routeId) =>
			connection?.invoke("SubscribeRoute", { routeId }).catch(() => {}),
		),
		...[...tripRefs.keys()].map((tripId) =>
			connection?.invoke("SubscribeTrip", { tripId }).catch(() => {}),
		),
	]);
}

function retain(map: Map<number, number>, id: number) {
	const count = map.get(id) ?? 0;
	map.set(id, count + 1);
	return count === 0;
}

function release(map: Map<number, number>, id: number) {
	const count = (map.get(id) ?? 1) - 1;
	if (count <= 0) map.delete(id);
	else map.set(id, count);
}

export const trackingHub = {
	subscribeRoute(routeId: number) {
		if (retain(routeRefs, routeId)) void invoke("SubscribeRoute", { routeId });
		return () => release(routeRefs, routeId);
	},
	subscribeTrip(tripId: number) {
		if (retain(tripRefs, tripId)) void invoke("SubscribeTrip", { tripId });
		return () => release(tripRefs, tripId);
	},
	/** Driver GPS over the hub. Same validation as POST …/locations. */
	async publishLocation(tripId: number, sample: LocationSample) {
		const hub = await ensureStarted();
		if (!hub) return false;
		await hub.invoke("PublishLocation", { tripId, sample });
		return true;
	},
	/** After sign-in or sign-out the cookie changed: connect again with it. */
	async restart() {
		const old = connection;
		connection = null;
		await old?.stop().catch(() => {});
		if (routeRefs.size || tripRefs.size) await ensureStarted();
	},
};

/** Live updates for one route while the calling screen is mounted. */
export function useRouteLiveUpdates(routeId: number | null | undefined) {
	useEffect(() => {
		if (!routeId) return;
		return trackingHub.subscribeRoute(routeId);
	}, [routeId]);
}

/** Live updates for one trip while the calling screen is mounted. */
export function useTripLiveUpdates(tripId: number | null | undefined) {
	useEffect(() => {
		if (!tripId) return;
		return trackingHub.subscribeTrip(tripId);
	}, [tripId]);
}
