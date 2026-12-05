import * as Location from "expo-location";
import { create } from "zustand";
import { errorMessage } from "@/api/client";
import { trackingApi } from "@/api/endpoints/tracking";
import type { LocationAck } from "@/api/types";
import type { Coordinate } from "@/common/interfaces/Location";

/**
 * Shares the bus position while the driver's trip is running: watches the
 * device location and POSTs each sample to /driver/trips/{id}/locations.
 *
 * The API rejects a sample whose `sequence` does not increase, including
 * across app restarts, so the sequence is the capture time in seconds.
 * Losing the connection never ends the trip (doc: "Mất kết nối không tự kết
 * thúc chuyến") — samples simply fail until it is back.
 *
 * Foreground only for now: sharing stops when the app is closed. Background
 * sharing needs expo-task-manager and the background location permission.
 */

type GpsState = {
	tripId: number | null;
	status: "idle" | "starting" | "sharing" | "denied" | "error";
	lastAck: LocationAck | null;
	lastError: string | null;
	sentCount: number;
	/** The phone's latest position while sharing, for the map dot. */
	position: Coordinate | null;
	start: (tripId: number) => Promise<void>;
	stop: () => void;
};

let subscription: Location.LocationSubscription | null = null;
let lastSequence = 0;

export const useGpsPublisher = create<GpsState>((set, get) => ({
	tripId: null,
	status: "idle",
	lastAck: null,
	lastError: null,
	sentCount: 0,
	position: null,

	start: async (tripId) => {
		if (get().tripId === tripId && get().status === "sharing") return;
		get().stop();
		set({ tripId, status: "starting", lastError: null, sentCount: 0 });

		const { status } = await Location.requestForegroundPermissionsAsync();
		if (status !== "granted") {
			set({ status: "denied" });
			return;
		}

		try {
			subscription = await Location.watchPositionAsync(
				{
					accuracy: Location.Accuracy.High,
					timeInterval: 5000,
					distanceInterval: 10,
				},
				async (position) => {
					if (get().tripId !== tripId) return;
					const sequence = Math.max(
						Math.floor(position.timestamp / 1000),
						lastSequence + 1,
					);
					lastSequence = sequence;
					const { coords } = position;
					set({
						position: {
							latitude: coords.latitude,
							longitude: coords.longitude,
						},
					});
					try {
						const ack = await trackingApi.publishLocation(tripId, {
							latitude: coords.latitude,
							longitude: coords.longitude,
							accuracyMeters: coords.accuracy ?? null,
							headingDegrees:
								coords.heading !== null && coords.heading >= 0
									? coords.heading
									: null,
							speedKmh:
								coords.speed !== null && coords.speed >= 0
									? Math.round(coords.speed * 3.6 * 10) / 10
									: null,
							capturedAtUtc: new Date(position.timestamp).toISOString(),
							sequence,
						});
						set((s) => ({
							status: "sharing",
							lastAck: ack,
							lastError: null,
							sentCount: s.sentCount + 1,
						}));
					} catch (error) {
						set({ lastError: errorMessage(error, "GPS upload failed") });
					}
				},
			);
			set({ status: "sharing" });
		} catch (error) {
			set({
				status: "error",
				lastError: errorMessage(error, "GPS unavailable"),
			});
		}
	},

	stop: () => {
		subscription?.remove();
		subscription = null;
		set({ tripId: null, status: "idle", position: null });
	},
}));
