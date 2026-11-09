import type { Coordinate } from "@/common/interfaces/Location";

/**
 * Where a map opens when nothing better is known: central Ho Chi Minh City.
 *
 * Without it the native map opens at 0,0 — open sea off West Africa.
 */
export const DEFAULT_MAP_CENTER: Coordinate = {
	latitude: 10.762622,
	longitude: 106.660172,
};

/**
 * Whether a coordinate is a real place: finite numbers, in range, and not
 * exactly 0,0 — what a missing value turns into once coerced, and never a
 * place anyone means.
 */
export function isUsableCoordinate(c: unknown): c is Coordinate {
	if (!c || typeof c !== "object") return false;
	const { latitude, longitude } = c as Record<string, unknown>;
	return (
		typeof latitude === "number" &&
		typeof longitude === "number" &&
		Number.isFinite(latitude) &&
		Number.isFinite(longitude) &&
		Math.abs(latitude) <= 90 &&
		Math.abs(longitude) <= 180 &&
		!(latitude === 0 && longitude === 0)
	);
}
