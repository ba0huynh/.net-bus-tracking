import { queryClient } from "@/features/query/query-client";
import type { PlaceDetailType, PlaceItemType } from "./place.type";
import { notifyPlaceCreated } from "./place-created.events";

/**
 * Cache keys for the employer's saved places. `all` is the prefix of the rest.
 *
 * Apart from the hooks in `place.query`, which need the session: the place
 * screens change the list after a save, and the job form reads it on submit,
 * both from outside a hook.
 */
export const placeKeys = {
	all: ["places"] as const,
	list: ["places", "list"] as const,
	detail: (placeId: string) => ["places", "detail", placeId] as const,
};

/** The list as last read, or an empty one when it has not been. */
export function getPlaces() {
	return queryClient.getQueryData<PlaceItemType[]>(placeKeys.list) ?? [];
}

/**
 * Changes the list in place, for what a save has just made certain. Does
 * nothing before the list has been read: the first read will bring the truth.
 */
function updatePlaces(update: (places: PlaceItemType[]) => PlaceItemType[]) {
	queryClient.setQueryData<PlaceItemType[]>(placeKeys.list, (places) =>
		places ? update(places) : places,
	);
}

/** Adds a freshly created place to the list and notifies subscribers. */
export function addPlace(place: PlaceItemType) {
	updatePlaces((places) => places.concat(place));
	notifyPlaceCreated(place);
}

/**
 * Adds or replaces a listed place without announcing a creation — used by the
 * detail screen, where firing `onPlaceCreated` would hijack pickers elsewhere.
 */
export function upsertPlace(place: PlaceItemType) {
	updatePlaces((places) =>
		places.some((p) => p.id === place.id)
			? places.map((p) => (p.id === place.id ? place : p))
			: places.concat(place),
	);
}

/**
 * Takes a deleted place off the list, and drops what was read of it, so an
 * old link to it finds nothing rather than the place as it was.
 */
export function removePlace(placeId: string) {
	updatePlaces((places) => places.filter((p) => p.id !== placeId));
	queryClient.removeQueries({ queryKey: placeKeys.detail(placeId) });
}

/**
 * Takes multiple deleted places off the list, and drops what was read of them.
 */
export function removePlaces(placeIds: string[]) {
	const idSet = new Set(placeIds);
	updatePlaces((places) => places.filter((p) => !idSet.has(p.id)));
	for (const id of placeIds) {
		queryClient.removeQueries({ queryKey: placeKeys.detail(id) });
	}
}

/** Changes one place's detail in place. Does nothing before it has been read. */
export function updatePlaceDetail(
	placeId: string,
	update: (place: PlaceDetailType) => PlaceDetailType,
) {
	queryClient.setQueryData<PlaceDetailType>(
		placeKeys.detail(placeId),
		(place) => (place ? update(place) : place),
	);
}
