import { useQueries } from "@tanstack/react-query";
import { useMemo } from "react";
import env from "@/../env";
import { qk } from "@/api/query-keys";
import type { JourneyOption, JourneyPoint } from "@/api/types";

/**
 * Walking paths along real streets for the walking legs of a journey, from
 * the Geoapify Routing API (mode=walk). The backend only gives the two ends
 * of each walk, so without this the map draws a straight line.
 *
 * Only the drawing changes: walk times and distances in the journey still
 * come from the API's straight-line estimate. With no key, or when a request
 * fails, the leg keeps its straight line.
 */

const ROUTING_URL = "https://api.geoapify.com/v1/routing";
/** Shorter walks are drawn straight; a route would look the same. */
const MIN_WALK_METERS = 25;

type LonLat = [number, number];

const round = (n: number) => Math.round(n * 1e5) / 1e5;

async function fetchWalkPath(
	from: JourneyPoint,
	to: JourneyPoint,
	signal: AbortSignal,
): Promise<LonLat[] | null> {
	const params = new URLSearchParams({
		waypoints: `${from.latitude},${from.longitude}|${to.latitude},${to.longitude}`,
		mode: "walk",
		format: "geojson",
		apiKey: env.GEOAPIFY_KEY,
	});
	const response = await fetch(`${ROUTING_URL}?${params}`, { signal });
	if (!response.ok)
		throw new Error(`Geoapify routing: HTTP ${response.status}`);
	const body = (await response.json()) as {
		features?: { geometry?: { type: string; coordinates: unknown } }[];
	};
	const geometry = body.features?.[0]?.geometry;
	if (!geometry) return null;
	const lines =
		geometry.type === "MultiLineString"
			? (geometry.coordinates as LonLat[][])
			: geometry.type === "LineString"
				? [geometry.coordinates as LonLat[]]
				: [];
	const path = lines.flat();
	// Join the street path to the exact points the journey starts and ends at.
	return path.length >= 2
		? [[from.longitude, from.latitude], ...path, [to.longitude, to.latitude]]
		: null;
}

/** Street paths for the journey's walking legs, by leg index. */
export function useWalkPaths(journey: JourneyOption | undefined) {
	const walks = env.GEOAPIFY_KEY
		? (journey?.legs ?? []).flatMap((leg, index) =>
				leg.mode === "Walk" && (leg.distanceMeters ?? 0) >= MIN_WALK_METERS
					? [{ index, from: leg.from, to: leg.to }]
					: [],
			)
		: [];
	const data = useQueries({
		queries: walks.map((w) => ({
			queryKey: qk.walkPath(
				round(w.from.latitude),
				round(w.from.longitude),
				round(w.to.latitude),
				round(w.to.longitude),
			),
			queryFn: ({ signal }: { signal: AbortSignal }) =>
				fetchWalkPath(w.from, w.to, signal),
			// Streets do not move: one request per pair of points.
			staleTime: Number.POSITIVE_INFINITY,
			retry: 1,
		})),
		// Structurally shared, so the map below changes only with new paths.
		combine: (results) => results.map((r) => r.data ?? null),
	});
	const indexes = walks.map((w) => w.index).join(",");
	return useMemo(() => {
		const paths = new Map<number, LonLat[]>();
		indexes.split(",").forEach((index, i) => {
			const path = data[i];
			if (index && path) paths.set(Number(index), path);
		});
		return paths;
	}, [data, indexes]);
}
