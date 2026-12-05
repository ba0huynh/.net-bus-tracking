import * as Location from "expo-location";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Coordinate } from "@/common/interfaces/Location";

/**
 * The device position, asked for on demand ("near me"). Never at launch: the
 * permission prompt should come from a tap that explains why.
 *
 * After the first fix it keeps following the device (every 5 s or 10 m)
 * until the screen unmounts, so the dot on the map moves as you walk.
 */
export default function useDeviceLocation() {
	const [location, setLocation] = useState<Coordinate | null>(null);
	const [status, setStatus] = useState<
		"idle" | "locating" | "denied" | "error"
	>("idle");
	const watch = useRef<Location.LocationSubscription | null>(null);
	const mounted = useRef(true);

	useEffect(() => {
		mounted.current = true;
		return () => {
			mounted.current = false;
			watch.current?.remove();
			watch.current = null;
		};
	}, []);

	const follow = useCallback(async () => {
		if (watch.current) return;
		try {
			const subscription = await Location.watchPositionAsync(
				{
					accuracy: Location.Accuracy.Balanced,
					timeInterval: 5000,
					distanceInterval: 10,
				},
				(position) =>
					setLocation({
						latitude: position.coords.latitude,
						longitude: position.coords.longitude,
					}),
			);
			// Unmounted, or another tap started a watch, while this one started.
			if (!mounted.current || watch.current) subscription.remove();
			else watch.current = subscription;
		} catch {
			// The one-off fix is still shown; it just stops following.
		}
	}, []);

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
			void follow();
			return coords;
		} catch {
			setStatus("error");
			return null;
		}
	}, [follow]);

	return { location, status, locate };
}
