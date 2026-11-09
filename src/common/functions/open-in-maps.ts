import { Linking, Platform } from "react-native";

type Coordinates = { latitude: number; longitude: number };

/**
 * A place's pin when it has one: `location`, or the `latitude` / `longitude`
 * a job search result carries. Null when it has neither, or not both numbers.
 */
export function placeCoordinates(place: {
	location?: Coordinates | null;
	latitude?: number | null;
	longitude?: number | null;
}): Coordinates | null {
	const latitude = place.location?.latitude ?? place.latitude;
	const longitude = place.location?.longitude ?? place.longitude;
	return typeof latitude === "number" && typeof longitude === "number"
		? { latitude, longitude }
		: null;
}

/**
 * Opens a place in the phone's map app, or Google Maps on the web: at its pin
 * when it has one, else as a search for its address.
 */
export function openInMaps(place: {
	address?: string | null;
	location?: Coordinates | null;
	latitude?: number | null;
	longitude?: number | null;
}) {
	const pin = placeCoordinates(place);
	if (pin) {
		const { latitude, longitude } = pin;
		const url = Platform.select({
			ios: `maps:0,0?q=${latitude},${longitude}`,
			android: `geo:0,0?q=${latitude},${longitude}`,
			default: `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`,
		});
		Linking.openURL(url!).catch(() => {});
		return;
	}
	if (place.address) {
		Linking.openURL(
			`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place.address)}`,
		).catch(() => {});
	}
}
