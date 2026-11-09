import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Notifications from "expo-notifications";
import { router, usePathname, useRootNavigationState } from "expo-router";
import type React from "react";
import {
	createContext,
	type ReactNode,
	useContext,
	useEffect,
	useRef,
	useState,
} from "react";
import { Platform } from "react-native";
import registerForPushNotificationsAsync from "@/common/utils/registerForPushNotificationsAsync";
import { handleEndCallPush } from "@/features/call/end-call-push";
import { handleCreditTopup } from "@/features/credit-topup/credit-topup.events";
import { refreshNotifications } from "@/features/notification/notification.keys";
import { resolveNotificationScreen } from "@/features/notification/notification-screen";
import {
	getWebPushStatus,
	onWebPushForeground,
	registerWebPush,
	type WebPushStatus,
} from "@/features/web-push/web-push";

interface NotificationContextInterface {
	expoPushToken: string | null;
	notification: Notifications.Notification | null;
	error: Error | null;
	deviceToken: string | null;
	wasRegistered: boolean;
	notificationIsDisabled: boolean;
	/** Web only: this browser's FCM token for push, once it has been allowed. */
	webPushToken: string | null;
	/** Web only: where push stands in this browser. "unsupported" everywhere else. */
	webPushStatus: WebPushStatus;
	/** Web only: asks the browser for permission and registers. Call it from a tap. */
	enableWebPush: () => Promise<void>;
}
const STORAGE_KEY = "last_handled_notification_id";
const MAX_HISTORY = 10;
const NotificationContext = createContext<
	NotificationContextInterface | undefined
>(undefined);

export const useNotification = () => {
	const context = useContext(NotificationContext);
	if (context === undefined) {
		throw new Error("useNotification must be used in a NotificationProvider");
	}
	return context;
};

interface NotificationContextProps {
	children: ReactNode;
}

export const NotificationProvider: React.FC<NotificationContextProps> = ({
	children,
}) => {
	const pathname = usePathname();
	const pathnameRef = useRef(pathname);
	const [expoPushToken, setExpoPushToken] =
		useState<NotificationContextInterface["expoPushToken"]>(null);
	const [deviceToken, setDeviceToken] =
		useState<NotificationContextInterface["deviceToken"]>(null);
	const [notification, setNotification] =
		useState<Notifications.Notification | null>(null);
	const [wasRegistered, setWasRegistered] = useState(false);
	const [error, setError] = useState<Error | null>(null);
	const notificationIsDisabled = wasRegistered && !expoPushToken;
	const [webPushToken, setWebPushToken] = useState<string | null>(null);
	const [webPushStatus, setWebPushStatus] =
		useState<WebPushStatus>("unsupported");

	// Web: push goes through the browser, not Expo. Registers by itself only when
	// the person already allowed notifications; otherwise waits for enableWebPush.
	useEffect(() => {
		if (Platform.OS !== "web") return;
		let cancelled = false;
		(async () => {
			const status = await getWebPushStatus();
			if (cancelled) return;
			setWebPushStatus(status);
			if (status !== "on") return;
			const token = await registerWebPush({ prompt: false });
			if (!cancelled) setWebPushToken(token);
		})();
		// A push that lands while the page is open shows nothing by itself: the
		// unread dot and an open list are refreshed instead.
		const stop = onWebPushForeground(() => refreshNotifications());
		return () => {
			cancelled = true;
			stop();
		};
	}, []);

	const enableWebPush = async () => {
		const token = await registerWebPush({ prompt: true });
		setWebPushToken(token);
		setWebPushStatus(await getWebPushStatus());
	};
	useEffect(() => {
		pathnameRef.current = pathname;
	}, [pathname]);
	const navigationState = useRootNavigationState();
	const handledIdsRef = useRef<string[]>([]);
	useEffect(() => {
		// Push is native-only — see the guard in the effect below.
		if (Platform.OS === "web") return;
		Notifications.setNotificationHandler({
			handleNotification: async (notification) => {
				// A top-up gets the app's own banner — the same one the socket shows —
				// so the balance and the list update with it, and a phone that also
				// received the socket event does not get a second, OS banner on top.
				if (handleCreditTopup(notification.request.content.data)) {
					return {
						shouldPlaySound: false,
						shouldSetBadge: false,
						shouldShowBanner: false,
						shouldShowList: false,
					};
				}
				const screen = notification.request.content.data?.["screen"];
				const normalize = (p: string) => p.split("?")[0].replace(/\/$/, "");
				const isOnScreen =
					typeof screen === "string" &&
					normalize(pathnameRef.current) === normalize(screen);

				return {
					shouldPlaySound: !isOnScreen,
					shouldSetBadge: false,
					shouldShowBanner: !isOnScreen,
					shouldShowList: !isOnScreen,
				};
			},
		});
	}, []);
	useEffect(() => {
		// Push is native-only: on web `getLastNotificationResponse` and the token
		// calls throw "not available on web", which crashed the app on load.
		// `wasRegistered` stays false, so nothing sends a token and job alerts do
		// not warn that notifications are off — they are not a thing here.
		if (Platform.OS === "web") return;
		const setupNotificationHandler = async () => {
			// 1. Hydrate the Ref with the array from storage
			if (handledIdsRef.current.length === 0) {
				const cachedIds = await AsyncStorage.getItem(STORAGE_KEY);
				handledIdsRef.current = cachedIds ? JSON.parse(cachedIds) : [];
			}

			const handleNotificationTap = async (
				response: Notifications.NotificationResponse,
			) => {
				const { identifier } = response.notification.request;
				const data = response.notification.request.content.data;
				const raw = data?.["screen"];
				// Through the same mapping the notification list uses: the server's
				// values are hints, not app routes — `/jobs/{id}` is `/job/{id}` here,
				// and the organization invitation lives at `/organizations/invitations`
				// — so pushing them raw opened a missing screen. Values the mapping
				// does not know are already app routes and pass through unchanged.
				const screen =
					typeof raw === "string"
						? (resolveNotificationScreen(raw) ?? raw)
						: raw;
				if (handledIdsRef.current.includes(identifier)) {
					return;
				}

				if (navigationState?.key && screen && typeof screen === "string") {
					// Normalize both paths for comparison (strip trailing slash, query params)
					const normalize = (p: string) => p.split("?")[0].replace(/\/$/, "");
					if (normalize(pathnameRef.current) === normalize(screen)) {
						return;
					}

					const newHistory = [identifier, ...handledIdsRef.current].slice(
						0,
						MAX_HISTORY,
					);
					handledIdsRef.current = newHistory;
					await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(newHistory));

					setTimeout(() => router.push(screen as any), 0);
				}
			};

			// 4. Process initial notification
			const lastResponse = Notifications.getLastNotificationResponse();
			if (lastResponse) {
				await handleNotificationTap(lastResponse);
			}

			// 5. Listener for future taps
			const responseListener =
				Notifications.addNotificationResponseReceivedListener(
					handleNotificationTap,
				);
			return responseListener;
		};

		// Execute the setup
		const listenerPromise = setupNotificationHandler();

		// Standard non-async setup
		registerForPushNotificationsAsync()
			.then(({ expoPushToken, deviceToken }) => {
				setExpoPushToken(expoPushToken ?? null);
				setDeviceToken(deviceToken ?? null);
			})
			.catch((error) => setError(error))
			.finally(() => setWasRegistered(true));

		const notificationListener = Notifications.addNotificationReceivedListener(
			(notification) => {
				// Belt and braces for a hangup that arrives as a push while the app is
				// open — the socket usually wins this race, and the handler dedupes.
				handleEndCallPush(notification.request.content.data);
				setNotification(notification);
				// Most pushes are also rows in the notification list: the unread dot
				// and an open list should show this one without a pull-to-refresh.
				refreshNotifications();
			},
		);

		return () => {
			notificationListener.remove();
			listenerPromise.then((res) => res?.remove());
		};
	}, [navigationState?.key]);
	return (
		<NotificationContext.Provider
			value={{
				expoPushToken,
				notification,
				error,
				deviceToken,
				wasRegistered,
				notificationIsDisabled,
				webPushToken,
				webPushStatus,
				enableWebPush,
			}}
		>
			{children}
		</NotificationContext.Provider>
	);
};
