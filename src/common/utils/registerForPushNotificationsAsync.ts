import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import {
	NOTIFICATION_SOUNDS,
	notificationSoundChannelId,
} from "@/features/notification-sound/notification-sound.catalog";

export default async function registerForPushNotificationsAsync() {
	if (Platform.OS === "android") {
		await Notifications.setNotificationChannelAsync("default", {
			name: "default",
			importance: Notifications.AndroidImportance.MAX,
			vibrationPattern: [0, 250, 250, 250],
			lightColor: "#FF231F7C",
		});
		// A channel's sound is fixed when it is created, so each sound the user can
		// pick gets a channel of its own, and the server posts a push to the one the
		// device chose. Safe to run on every start: an existing channel is kept.
		await Promise.all(
			NOTIFICATION_SOUNDS.map((sound) =>
				Notifications.setNotificationChannelAsync(
					notificationSoundChannelId(sound),
					{
						name: sound.name,
						importance: Notifications.AndroidImportance.MAX,
						vibrationPattern: [0, 250, 250, 250],
						lightColor: "#FF231F7C",
						sound: sound.file,
					},
				),
			),
		);
	}

	if (Device.isDevice) {
		const permissions = await Notifications.getPermissionsAsync();
		let finalStatus = permissions.status;

		if (finalStatus !== "granted") {
			const requestPermissions = await Notifications.requestPermissionsAsync();
			finalStatus = requestPermissions.status;
		}

		if (finalStatus !== "granted") {
			throw new Error(
				"Permission not granted to get push token for push notification!",
			);
		}
		const projectId =
			Constants.expoConfig?.extra?.eas?.projectId ??
			Constants.easConfig?.projectId;

		if (!projectId) {
			throw new Error("Project ID not found in configuration.");
		}

		try {
			const [expo, device] = await Promise.all([
				Notifications.getExpoPushTokenAsync({ projectId }),
				Notifications.getDevicePushTokenAsync(),
			]);
			return { expoPushToken: expo.data, deviceToken: device.data as string };
		} catch (e: unknown) {
			throw new Error(`Failed to fetch token: ${e}`);
		}
	} else {
		throw new Error("Must use physical device for push notifications");
	}
}
