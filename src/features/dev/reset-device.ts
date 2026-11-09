import AsyncStorage from "@react-native-async-storage/async-storage";
import { GoogleSignin } from "@react-native-google-signin/google-signin";
import * as FileSystem from "expo-file-system/legacy";
import { Image } from "expo-image";
import * as Notifications from "expo-notifications";
import * as Updates from "expo-updates";
import { DevSettings, Linking, Platform } from "react-native";
import { queryClient } from "@/features/query/query-client";

/**
 * Development only: put the app back the way a fresh install finds it — signed
 * out, nothing stored, nothing cached — then restart it, so the first-launch
 * flow (onboarding, the worker/employer choice, permission prompts) can be run
 * again without reinstalling.
 *
 * What it cannot do is take back permissions. Neither iOS nor Android lets an
 * app revoke what the user granted it (notifications, location, camera,
 * tracking); only the system can. `openAppSettings` goes to where that is done
 * — on Android, "Storage → Clear data" there also resets every permission; on
 * iOS they are switched off one by one, or reset by reinstalling.
 *
 * Each step is on its own: one that fails (no Google session, a file in use)
 * must not stop the rest from being cleared.
 */
export async function resetDevice(signOut: () => Promise<void>) {
	const step = async (name: string, run: () => unknown) => {
		try {
			await run();
		} catch (error) {
			console.warn(`[reset-device] ${name} failed`, error);
		}
	};

	// First, while the session still exists: revokes it on the server and drops
	// this device's push tokens there, so the old account stops notifying it.
	await step("sign out", signOut);
	await step("google", async () => {
		if (Platform.OS === "web") return;
		await GoogleSignin.revokeAccess();
		await GoogleSignin.signOut();
	});

	await step("query cache", () => queryClient.clear());
	await step("async storage", () => AsyncStorage.clear());
	await step("image memory cache", () => Image.clearMemoryCache());
	await step("image disk cache", () => Image.clearDiskCache());

	if (Platform.OS === "web") {
		await step("web storage", () => {
			globalThis.localStorage?.clear();
			globalThis.sessionStorage?.clear();
		});
		await step("service workers", async () => {
			const registrations = await navigator.serviceWorker?.getRegistrations();
			await Promise.all((registrations ?? []).map((r) => r.unregister()));
		});
		await step("cache storage", async () => {
			const keys = await globalThis.caches?.keys();
			await Promise.all((keys ?? []).map((key) => caches.delete(key)));
		});
		window.location.reload();
		return;
	}

	await step("notifications", async () => {
		await Notifications.cancelAllScheduledNotificationsAsync();
		await Notifications.dismissAllNotificationsAsync();
		await Notifications.setBadgeCountAsync(0);
	});
	// The app's own folders: chat attachments, saved QR codes, downloads.
	// Hidden entries stay: on Android the document folder is the app's files
	// folder, where expo-updates keeps the downloaded update (.expo-internal) —
	// deleting it would pull the running bundle out from under the restart.
	// Reverse-DNS folders stay too: on iOS the cache folder holds the system's
	// own (`com.jobfling.jobfling/com.apple.metalfe`, the Metal shader cache),
	// and once deleted iOS would not let the map write its shaders there again
	// — "Operation not permitted" until a reinstall. None of ours are named so.
	for (const dir of [FileSystem.cacheDirectory, FileSystem.documentDirectory]) {
		if (!dir) continue;
		await step(`files in ${dir}`, async () => {
			const names = await FileSystem.readDirectoryAsync(dir);
			await Promise.all(
				names
					.filter((name) => !name.startsWith(".") && !name.startsWith("com."))
					.map((name) =>
						FileSystem.deleteAsync(dir + name, { idempotent: true }),
					),
			);
		});
	}

	// A restart rather than a navigation: every in-memory store (zustand,
	// contexts) starts empty only when the JS starts over.
	if (__DEV__) DevSettings.reload();
	else await Updates.reloadAsync();
}

/** The system screen where this app's permissions are reset. */
export function openAppSettings() {
	return Linking.openSettings();
}
