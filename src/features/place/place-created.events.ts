import type { PlaceItemType } from "./place.type";

type PlaceCreatedCallback = (place: PlaceItemType) => void;

// A plain set, not state: subscribing must not re-render subscribers.
const placeCreatedCallbacks = new Set<PlaceCreatedCallback>();

/** Runs `cb` whenever a place is created. Returns an unsubscribe function. */
export function onPlaceCreated(cb: PlaceCreatedCallback) {
	placeCreatedCallbacks.add(cb);
	return () => {
		placeCreatedCallbacks.delete(cb);
	};
}

/** Tells every subscriber about a place that has just been created. */
export function notifyPlaceCreated(place: PlaceItemType) {
	placeCreatedCallbacks.forEach((cb) => {
		cb(place);
	});
}
