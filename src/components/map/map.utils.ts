import { DEFAULT_MAP_CENTER } from "@/common/constants/map";
import type {
	MapFocus,
	MapMarker,
	MapRouteLine,
	MapStop,
	MapVehicle,
} from "./map.types";

/** Journey start (green) and end (red) markers. */
export const MARKER_COLORS = {
	origin: "#16A34A",
	destination: "#DC2626",
} as const;

/** Bus dot colours by GPS freshness (doc: Live / Stale / Offline). */
export const FRESHNESS_COLORS = {
	Live: "#16A34A",
	Stale: "#F59E0B",
	Offline: "#9CA3AF",
} as const;

export function freshnessColor(freshness: string, liveColor?: string) {
	if (freshness === "Stale") return FRESHNESS_COLORS.Stale;
	if (freshness === "Offline") return FRESHNESS_COLORS.Offline;
	return liveColor ?? FRESHNESS_COLORS.Live;
}

export const DEFAULT_CENTER: [number, number] = [
	DEFAULT_MAP_CENTER.longitude,
	DEFAULT_MAP_CENTER.latitude,
];
export const DEFAULT_ZOOM = 12;

export function routesToGeoJSON(
	routes: MapRouteLine[] = [],
): GeoJSON.FeatureCollection {
	return {
		type: "FeatureCollection",
		features: routes
			.filter((r) => r.coordinates.length >= 2)
			.map((r) => ({
				type: "Feature",
				id: String(r.id),
				properties: {
					id: String(r.id),
					color: r.color,
					opacity: r.dimmed ? 0.35 : 0.95,
					width: r.dashed ? 3 : r.dimmed ? 3 : 5,
					dashed: r.dashed ? 1 : 0,
				},
				geometry: { type: "LineString", coordinates: r.coordinates },
			})),
	};
}

export function stopsToGeoJSON(
	stops: MapStop[] = [],
): GeoJSON.FeatureCollection {
	return {
		type: "FeatureCollection",
		features: stops.map((s) => ({
			type: "Feature",
			id: s.id,
			properties: {
				stopId: s.id,
				name: s.name,
				selected: s.selected ? 1 : 0,
			},
			geometry: { type: "Point", coordinates: [s.longitude, s.latitude] },
		})),
	};
}

export function vehiclesToGeoJSON(
	vehicles: MapVehicle[] = [],
): GeoJSON.FeatureCollection {
	return {
		type: "FeatureCollection",
		features: vehicles.map((v) => ({
			type: "Feature",
			id: v.id,
			properties: {
				vehicleId: v.id,
				color: freshnessColor(v.freshness, v.color),
				label: v.label ?? "",
				heading: v.headingDegrees ?? 0,
				hasHeading:
					v.headingDegrees === null || v.headingDegrees === undefined ? 0 : 1,
			},
			geometry: { type: "Point", coordinates: [v.longitude, v.latitude] },
		})),
	};
}

export function markersToGeoJSON(
	markers: MapMarker[] = [],
): GeoJSON.FeatureCollection {
	return {
		type: "FeatureCollection",
		features: markers.map((m) => ({
			type: "Feature",
			id: m.id,
			properties: {
				markerId: m.id,
				color: MARKER_COLORS[m.kind],
				label: m.label ?? "",
			},
			geometry: { type: "Point", coordinates: [m.longitude, m.latitude] },
		})),
	};
}

export function pointToGeoJSON(
	point: { latitude: number; longitude: number } | null | undefined,
): GeoJSON.FeatureCollection {
	return {
		type: "FeatureCollection",
		features: point
			? [
					{
						type: "Feature",
						properties: {},
						geometry: {
							type: "Point",
							coordinates: [point.longitude, point.latitude],
						},
					},
				]
			: [],
	};
}

/** `[sw, ne]` around the points, or null when there are none. */
export function boundsOf(
	coordinates: [number, number][],
): [[number, number], [number, number]] | null {
	if (!coordinates.length) return null;
	let minLon = Number.POSITIVE_INFINITY;
	let minLat = Number.POSITIVE_INFINITY;
	let maxLon = Number.NEGATIVE_INFINITY;
	let maxLat = Number.NEGATIVE_INFINITY;
	for (const [lon, lat] of coordinates) {
		minLon = Math.min(minLon, lon);
		minLat = Math.min(minLat, lat);
		maxLon = Math.max(maxLon, lon);
		maxLat = Math.max(maxLat, lat);
	}
	// One point (or all the same): pad so the camera does not zoom to the max.
	if (maxLon - minLon < 0.002 && maxLat - minLat < 0.002) {
		minLon -= 0.004;
		maxLon += 0.004;
		minLat -= 0.004;
		maxLat += 0.004;
	}
	return [
		[minLon, minLat],
		[maxLon, maxLat],
	];
}

/** A stable identity for a focus, so the camera moves only when it changes. */
export function focusKey(focus: MapFocus | null | undefined) {
	if (!focus) return "";
	if (focus.key) return focus.key;
	if (focus.kind === "center") {
		return `c:${focus.center.latitude.toFixed(5)},${focus.center.longitude.toFixed(5)},${focus.zoom ?? ""}`;
	}
	const b = boundsOf(focus.coordinates);
	return b
		? `b:${b
				.flat()
				.map((n) => n.toFixed(4))
				.join(",")}`
		: "";
}
