import * as Location from "expo-location";
import type { Coordinate } from "@/common/interfaces/Location";
import { useUserLocationStore } from "@/hooks/stores/UserLocation";

/**
 * Checks whether GPS services are enabled and foreground permission is granted.
 */
export async function checkDeviceLocationStatus(): Promise<{
	servicesEnabled: boolean;
	permissionGranted: boolean;
}> {
	try {
		const servicesEnabled = await Location.hasServicesEnabledAsync();
		const { status } = await Location.getForegroundPermissionsAsync();
		return {
			servicesEnabled,
			permissionGranted: status === "granted",
		};
	} catch {
		return { servicesEnabled: false, permissionGranted: false };
	}
}

/**
 * Retrieves the device's current GPS location coordinates.
 * Prompts for permission if not yet granted.
 * Returns null if location services are disabled or permission was denied.
 */
export async function getDeviceCurrentLocation(): Promise<Coordinate | null> {
	try {
		const servicesEnabled = await Location.hasServicesEnabledAsync();
		if (!servicesEnabled) {
			return null;
		}

		const { status } = await Location.requestForegroundPermissionsAsync();
		if (status !== "granted") {
			return null;
		}

		const position = await Location.getCurrentPositionAsync({
			accuracy: Location.Accuracy.Balanced,
		});

		const coords: Coordinate = {
			latitude: position.coords.latitude,
			longitude: position.coords.longitude,
		};
		useUserLocationStore.getState().setCurrnet(coords);
		return coords;
	} catch (e) {
		console.warn("[getDeviceCurrentLocation] error:", e);
		const store = useUserLocationStore.getState();
		return store.current ?? null;
	}
}
