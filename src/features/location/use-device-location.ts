import * as Location from "expo-location";
import { useCallback, useState } from "react";
import type { Coordinate } from "@/common/interfaces/Location";

/**
 * The device position, asked for on demand ("near me"). Never at launch: the
 * permission prompt should come from a tap that explains why.
 */
export default function useDeviceLocation() {
	const [location, setLocation] = useState<Coordinate | null>(null);
	const [status, setStatus] = useState<"idle" | "locating" | "denied" | "error">(
		"idle",
	);

	const locate = useCallback(async (): Promise<Coordinate | null> => {
		setStatus("locating");
		try {
			const { status: permission } =
				await Location.requestForegroundPermissionsAsync();
			if (permission !== "granted") {
				setStatus("denied");
				return null;
			}
			const position = await Location.getCurrentPositionAsync({
				accuracy: Location.Accuracy.Balanced,
			});
			const coords = {
				latitude: position.coords.latitude,
				longitude: position.coords.longitude,
			};
			setLocation(coords);
			setStatus("idle");
			return coords;
		} catch {
			setStatus("error");
			return null;
		}
	}, []);

	return { location, status, locate };
}
