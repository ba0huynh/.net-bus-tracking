import type {
	JourneyLeg,
	JourneyOption,
	JourneyPoint,
	RouteDetail,
	RoutePattern,
} from "@/api/types";
import type { MapRouteLine, MapStop } from "@/components/map/map.types";

/** Grey for the walking parts of a journey on the map. */
export const WALK_COLOR = "#6B7280";

const toLonLat = (p: JourneyPoint): [number, number] => [
	p.longitude,
	p.latitude,
];

function nearestIndex(
	coords: [number, number][],
	point: [number, number],
	from = 0,
) {
	let best = from;
	let bestDistance = Number.POSITIVE_INFINITY;
	for (let i = from; i < coords.length; i++) {
		const dx = coords[i][0] - point[0];
		const dy = coords[i][1] - point[1];
		const d = dx * dx + dy * dy;
		if (d < bestDistance) {
			bestDistance = d;
			best = i;
		}
	}
	return best;
}

/**
 * The part of a pattern's road geometry a bus leg rides, from the boarding
 * stop to the alighting one. Falls back to the stops in between, then to a
 * straight line, when the pattern is not loaded.
 */
function busLegPath(
	leg: JourneyLeg,
	pattern: RoutePattern | undefined,
): [number, number][] {
	const start = toLonLat(leg.fromStop ?? leg.from);
	const end = toLonLat(leg.toStop ?? leg.to);
	const line = pattern?.geometry.coordinates ?? [];
	if (line.length >= 2) {
		const i = nearestIndex(line, start);
		const j = nearestIndex(line, end, i);
		if (j > i) return [start, ...line.slice(i + 1, j), end];
	}
	if (pattern && leg.fromSequence != null && leg.toSequence != null) {
		const stops = pattern.stops
			.filter(
				(s) =>
					s.stop &&
					s.sequence >= (leg.fromSequence as number) &&
					s.sequence <= (leg.toSequence as number),
			)
			.sort((a, b) => a.sequence - b.sequence)
			.map((s) => toLonLat(s.stop as JourneyPoint));
		if (stops.length >= 2) return stops;
	}
	return [start, end];
}

/** Map lines for one journey: buses in their route colour, walks dashed grey. */
export function journeyLines(
	journey: JourneyOption | undefined,
	routes: RouteDetail[],
	fallbackColor: string,
	/** Street paths for walking legs, by leg index (see walk-route.ts). */
	walkPaths?: Map<number, [number, number][]>,
): MapRouteLine[] {
	if (!journey) return [];
	const patterns = new Map<number, RoutePattern>();
	const colors = new Map<number, string>();
	for (const r of routes) {
		colors.set(r.id, r.color);
		for (const p of r.patterns) patterns.set(p.id, p);
	}
	return journey.legs.flatMap((leg, i): MapRouteLine[] => {
		if (leg.mode === "Bus") {
			return [
				{
					id: `leg-${i}`,
					color: (leg.routeId && colors.get(leg.routeId)) || fallbackColor,
					coordinates: busLegPath(
						leg,
						leg.routePatternId ? patterns.get(leg.routePatternId) : undefined,
					),
				},
			];
		}
		if (leg.mode === "Walk") {
			return [
				{
					id: `leg-${i}`,
					color: WALK_COLOR,
					dashed: true,
					coordinates: walkPaths?.get(i) ?? [
						toLonLat(leg.from),
						toLonLat(leg.to),
					],
				},
			];
		}
		return [];
	});
}

/** The stops a journey boards, transfers at and leaves from. */
export function journeyStops(journey: JourneyOption | undefined): MapStop[] {
	const byId = new Map<number, MapStop>();
	for (const leg of journey?.legs ?? []) {
		if (leg.mode !== "Bus") continue;
		for (const s of [leg.fromStop, leg.toStop]) {
			if (s) byId.set(s.id, { ...s, selected: true });
		}
	}
	return [...byId.values()];
}

/** Every point of a journey, for fitting the camera around it. */
export function journeyBounds(
	journey: JourneyOption | undefined,
	routes: RouteDetail[],
): [number, number][] {
	return journeyLines(journey, routes, "").flatMap((l) => l.coordinates);
}

/** A journey shows live ETAs when any bus leg is timed from GPS. */
export function isLiveJourney(journey: JourneyOption) {
	return journey.legs.some(
		(l) =>
			l.timeSource === "GpsEstimate" || l.timeSource === "GpsAdjustedSchedule",
	);
}
