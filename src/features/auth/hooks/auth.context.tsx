import { GoogleSignin } from "@react-native-google-signin/google-signin";
import {
	AppleAuthenticationScope,
	signInAsync,
} from "expo-apple-authentication";
import * as Linking from "expo-linking";
import { router, usePathname } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import {
	createContext,
	useContext,
	useEffect,
	useEffectEvent,
	useRef,
	useState,
} from "react";
import { Platform } from "react-native";
import Toast from "react-native-toast-message";
import * as z from "zod";
import { parseData } from "@/common/functions/parseData";
import { AuthSchema } from "@/common/schemas/auth.schema";
import API_ROUTES from "@/constants/route";
import AuthApi from "@/features/auth/api/auth.api";
import type AuthApiTypes from "@/features/auth/api/auth.api.type";
import type {
	Auth,
	AuthContextValue,
	AuthState,
	EmailAction,
	UpdateUserType,
} from "@/features/auth/auth.type";
import { clearHomeCache } from "@/features/init/home-cache";
import { useNotificationSoundStore } from "@/features/notification-sound/notification-sound.store";
import storageHelper from "@/helpers/storage.helper";
import i18n from "@/i18n";
import FileService from "@/services/File";
import NotificationServices from "@/services/Notification";
import api from "@/utils/api";
import { useNotification } from "../../../hooks/contexts/notification.context";
import { resetAuthScopedStores } from "../auth.reset";
import useAuthStore from "./auth.store";

/**
 * Whether the user backed out of Apple's sheet rather than hitting a fault.
 *
 * expo-apple-authentication reports this as `ERR_REQUEST_CANCELED`; the
 * message is checked too because the code has been renamed between versions.
 */
function isAppleCancellation(error: unknown) {
	const code = (error as { code?: string } | null)?.code ?? "";
	const message = (error as { message?: string } | null)?.message ?? "";
	return /ERR_REQUEST_CANCELED|ERR_CANCELED/i.test(`${code} ${message}`);
}
/** Exported so a token written from elsewhere lands where the app reads it. */
export const authTokenStorageKey = "auth_token";
const storeKey = authTokenStorageKey;
export const notificationTokenValidateKey = "notificationTokenValidateKey";

/**
 * Web: the session token a Google or Apple sign-in redirected back with.
 *
 * Both web sign-ins are full-page redirects, so the token arrives in the URL
 * of the page load that follows — in the fragment (`#token=`), where the
 * server now puts it. The fragment is never sent to any server, so it stays
 * out of logs and Referer headers, and Expo Router does not read it, so it
 * cannot become a route param.
 *
 * `?token=` is still read, for a server not yet sending the fragment. That
 * form was the leak: the router took it as a param of the first screen and
 * wrote it back into the address bar on its next update, undoing the
 * `replaceState` below — the effect further down clears the param too.
 *
 * It is taken here, when this module first loads — before any effect runs —
 * and written straight to storage, so the start-up init reads it like any
 * saved session. It used to be picked up in an effect instead, which raced
 * init: init read storage while it was still empty, asked the server with no
 * token, and its "nobody is signed in" answer then signed the user out and
 * deleted the token the effect had just saved.
 *
 * Written to `localStorage` directly because this has to be synchronous;
 * AsyncStorage's web build keeps the value there as the same plain string.
 */
const oauthRedirect = (() => {
	if (Platform.OS !== "web" || typeof window === "undefined") return null;
	try {
		const url = new URL(window.location.href);
		const fragment = new URLSearchParams(url.hash.replace(/^#/, ""));
		const fromQuery = !fragment.get("token") && !!url.searchParams.get("token");
		const token = fragment.get("token") ?? url.searchParams.get("token");
		if (!token) return null;
		fragment.delete("token");
		url.searchParams.delete("token");
		const restOfFragment = fragment.toString();
		window.history.replaceState(
			null,
			"",
			url.pathname + url.search + (restOfFragment ? `#${restOfFragment}` : ""),
		);
		window.localStorage.setItem(authTokenStorageKey, token);
		return { token, fromQuery };
	} catch {
		// Blocked storage (some private windows): the effect below still signs the
		// user in for this visit.
		return null;
	}
})();
const oauthRedirectToken = oauthRedirect?.token ?? null;

const authEndPoint = API_ROUTES.auth;
const userEndpoint = API_ROUTES.users;

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
	const pathname = usePathname();
	const { expoPushToken, deviceToken, wasRegistered, webPushToken } =
		useNotification();
	const signinSuccessCallbacksRef = useRef<Set<(auth: Auth) => void>>(
		new Set(),
	);
	const [state, setState] = useState<AuthState>({
		auth: null,
		isLoading: true,
	});

	const token = state.auth?.session.token || null;
	const handleSigninSuccess = (
		auth: Auth,
		options?: { navigateBack?: boolean },
	) => {
		console.log("auth", auth);
		setState({ auth, isLoading: false });
		storageHelper.set(storeKey, auth.session.token);
		// Every sign-in flow is opened on top of the screen that asked for it, so
		// going back is what returns the user to where they started. A caller that
		// is already on the screen it wants to stay on opts out.
		if (options?.navigateBack !== false) router.back();
		signinSuccessCallbacksRef.current.forEach((cb) => {
			cb(auth);
		});
	};
	const fetchSession = async (
		token: string,
		options?: { navigateBack?: boolean },
	) => {
		const auth = await AuthApi.getSession(token);
		if (!auth) {
			setState({ auth, isLoading: false });
			storageHelper.remove(storeKey);
		} else handleSigninSuccess(auth, options);
	};

	/**
	 * Web: finish a Google sign-in the browser has just been redirected back from.
	 *
	 * The web flow is a full-page redirect (see signInWithGoogle), so the token
	 * arrives as `?token=` on the page load that follows. It is taken out of the
	 * address bar straight away — it is a session credential and should not sit
	 * in history or be copied along with the URL. No `router.back()`: after a
	 * full reload there is no in-app screen to go back to.
	 */
	useEffect(() => {
		if (!oauthRedirectToken) return;
		// The old `?token=` form also lives in the router's params for the first
		// screen; left there, the next navigation puts it back in the address bar.
		if (oauthRedirect?.fromQuery) router.setParams({ token: undefined });
		fetchSession(oauthRedirectToken, { navigateBack: false });
	}, []);

	const handleNotification = useEffectEvent(async (token: string) => {
		const validate = parseData(
			z
				.object({
					expoPushToken: z.string().nullish(),
					token: z.string(),
					deviceToken: z.string().nullish(),
				})
				.nullable(),
			await storageHelper.getParse(notificationTokenValidateKey),
		);
		if (
			validate &&
			validate.expoPushToken === expoPushToken &&
			validate.token === token &&
			validate.deviceToken === deviceToken
		)
			return;

		// Only tokens that exist. `wasRegistered` is also true when registration
		// failed — notifications declined, an emulator, the web build — and then
		// both are null; posting them anyway sent `{ token: null }`, which the
		// server rejects.
		await Promise.all([
			deviceToken &&
				NotificationServices.postToken({
					notificationToken: deviceToken,
					token,
					type: Platform.OS === "android" ? "android" : "ios",
				}),
			expoPushToken &&
				NotificationServices.postToken({
					notificationToken: expoPushToken,
					token,
					type: "expo",
				}),
		]);
		// Only once the server has them. Written alongside the posts, a failed one
		// (no network at launch) was still recorded as sent, the check above then
		// skipped it on every later launch, and the phone never got a push again.
		await storageHelper.set(notificationTokenValidateKey, {
			expoPushToken,
			token,
			deviceToken,
		});
	});
	useEffect(() => {
		useAuthStore.setState({ auth: state.auth, isLoading: state.isLoading });
	}, [state.auth, state.isLoading]);
	useEffect(() => {
		if (!token || !wasRegistered) return;
		// A failed post is left unrecorded and tried again on the next launch.
		handleNotification(token).catch(() => {});
	}, [token, wasRegistered]);

	// The notification sound this phone chose goes to the server with its push
	// token, so the pushes it sends play that sound. Again whenever the choice
	// changes, and after every sign-in (the token row is the account's).
	const notificationSoundId = useNotificationSoundStore((s) => s.selectedId);
	const notificationSoundLoaded = useNotificationSoundStore((s) => s.wasLoaded);
	useEffect(() => {
		useNotificationSoundStore.getState().load();
	}, []);
	useEffect(() => {
		if (!token || !expoPushToken || !notificationSoundLoaded) return;
		void NotificationServices.postToken({
			notificationToken: expoPushToken,
			token,
			type: "expo",
			notificationSound: notificationSoundId,
		}).catch(() => {});
	}, [token, expoPushToken, notificationSoundId, notificationSoundLoaded]);
	// Web: this browser's push token, tied to whoever is signed in — again after
	// every sign-in, since the token row belongs to the account that last sent it.
	useEffect(() => {
		if (!token || !webPushToken) return;
		void NotificationServices.postToken({
			notificationToken: webPushToken,
			token,
			type: "web",
		}).catch(() => {});
	}, [token, webPushToken]);
	// A 401 on the current session (expired, signed out elsewhere, removed by an
	// admin): clear it here without calling the API — that token is already
	// dead, and signing it out would only get another 401. The ref keeps the
	// handler pointed at the latest `signOut`, which closes over current state.
	const signOutRef = useRef<(options?: { revoke?: boolean }) => Promise<void>>(
		async () => {},
	);
	const patchUserRef = useRef<(patch: Partial<Auth["user"]>) => void>(() => {});
	useEffect(() => {
		useAuthStore.setState({
			onSessionExpired: () => {
				signOutRef.current({ revoke: false });
			},
			// Through the ref for the same reason as signOut: the handler must reach
			// the latest `patchUser`, not the one from the first render.
			patchUser: (patch) => patchUserRef.current(patch),
		});
		return () =>
			useAuthStore.setState({ onSessionExpired: null, patchUser: null });
	}, []);

	const onSigninSuccess = (cb: (auth: Auth) => void) => {
		signinSuccessCallbacksRef.current.add(cb);
		return () => signinSuccessCallbacksRef.current.delete(cb); // unsubscribe
	};

	const signOut = async (options?: { revoke?: boolean }) => {
		const auth = state.auth;
		if (!auth) return;
		// `revoke: false` leaves the token alive server-side. Only the development
		// account switcher asks for that: revoking there would burn the very token
		// it saved to switch back with.
		if (options?.revoke !== false)
			AuthApi.signOut({
				token: auth.session.token,
				// On the web there is no phone token, and the browser's goes in its place.
				deviceToken: deviceToken ?? webPushToken,
				notificationToken: expoPushToken,
			});
		setState({ auth: null, isLoading: false });
		storageHelper.remove(storeKey);
		storageHelper.remove(notificationTokenValidateKey);
		// The saved home screen goes with the session — an employer's jobs most of all.
		clearHomeCache();
		resetAuthScopedStores();
	};
	signOutRef.current = signOut;
	/**
	 * Settles the session from what `/init` answered with.
	 *
	 * A null `auth` after we sent a token means the server would not accept it —
	 * expired, revoked, or the account is gone — so the copy in storage is dead
	 * and goes with it. Left there it was read again on every launch (see
	 * `handleInitForMode`, which reads the key directly because auth state is not
	 * populated yet at that point), so the app kept presenting a token the server
	 * had already rejected.
	 *
	 * Removing a key that was never set is harmless, so the signed-out case needs
	 * no special handling.
	 */
	const init = (auth: Auth | null, sentToken: string | null) => {
		// Functional, not `state.isLoading`: the caller holds this function from an
		// earlier render, and that copy of state can still say "loading" after a
		// sign-in has finished — which let a late "nobody is signed in" from init
		// sign the user straight back out.
		setState((prev) => (prev.isLoading ? { auth, isLoading: false } : prev));
		// Only the token init was sent can be declared dead, and only while it is
		// still the one stored. A sign-in that finished while init was in flight
		// has saved a different, valid token, which must stay.
		if (!auth && sentToken) {
			storageHelper.get(storeKey).then((stored) => {
				if (stored !== sentToken) return;
				storageHelper.remove(storeKey);
				// Goes with it: this record pairs a push token with the session that
				// registered it, and it is meaningless once that session is gone.
				storageHelper.remove(notificationTokenValidateKey);
			});
		}
	};
	const signInWithGoogle = async () => {
		// Web: a full-page redirect through the API's Google OAuth. The popup the
		// auth-session flow opens never reported back — the page it lands on would
		// have to call `maybeCompleteAuthSession` — so sign-in silently did nothing.
		// Lands on the home screen; the effect above picks up the token.
		if (Platform.OS === "web") {
			const redirectUri = `${window.location.origin}/`;
			window.location.assign(
				`${authEndPoint.social.google}?redirectUri=${encodeURIComponent(redirectUri)}`,
			);
			return;
		}

		const hasPlayServices = await GoogleSignin.hasPlayServices();

		if (!hasPlayServices) {
			const redirectUri = Linking.createURL(pathname);
			const result = await WebBrowser.openAuthSessionAsync(
				`${authEndPoint.social.google}?redirectUri=${encodeURIComponent(redirectUri)}`,
				redirectUri,
			);
			if (result.type !== "success") return;
			const url = result.url;
			const { queryParams } = Linking.parse(url);
			const token = queryParams!.token as string;
			await fetchSession(token);
		} else {
			await GoogleSignin.signOut(); // Ensure fresh account selection

			const { data } = await GoogleSignin.signIn();

			if (!data?.idToken) return;
			const auth = await AuthApi.googleOAuth({ idToken: data.idToken });
			handleSigninSuccess(auth);
		}
	};

	const handleEmail = async (email: string, type: EmailAction) => {
		await (type === "email-verification"
			? AuthApi.sendEmailVerification({ email })
			: AuthApi.sendPasswordRecovery({ email }));
	};

	const resetPassword = async (
		payload: AuthApiTypes["resetPassword"]["payload"],
	) => {
		return await AuthApi.resetPassword(payload);
	};
	const updateUser = async (data: UpdateUserType) => {
		if (!state.auth) return;
		const { image: imageData, ...updated } = data;
		let image: string | null | undefined;
		if (typeof imageData === "string" || !imageData) {
			image = imageData;
			if (imageData === null) {
				await api.fetch(userEndpoint.profile, {
					method: "DELETE",
					token,
				});
			}
		} else {
			const fileUri = imageData.uri;
			const fileType = "image/jpeg";
			const { key, uploadUrl } = await api.fetchJson<{
				uploadUrl: string;
				key: string;
			}>(userEndpoint.profile, {
				method: "POST",
				body: { mime: fileType },
				token,
			});
			await FileService.upload({
				file: fileUri,
				url: uploadUrl,

				type: fileType,
			});
			image = `${key}?v=${new Date().getTime()}`;
		}
		const user = await api.fetchJson<Auth["user"]>(userEndpoint.route, {
			method: "PATCH",
			token: state.auth.session.token,
			body: { ...updated, image },
		});
		setState((prev) => ({
			isLoading: false,
			auth: prev.auth
				? {
						...prev.auth,
						user,
					}
				: prev.auth,
		}));
	};

	/**
	 * Writes to the cached session user only — no request.
	 *
	 * For fields the server changes as a side effect of something else, where
	 * refetching would be the only alternative: `fetchSession` routes back on
	 * success, so it cannot be called from a screen the user is still on.
	 */
	const patchUser = (patch: Partial<Auth["user"]>) => {
		setState((prev) => ({
			...prev,
			auth: prev.auth
				? { ...prev.auth, user: { ...prev.auth.user, ...patch } }
				: prev.auth,
		}));
	};
	patchUserRef.current = patchUser;

	const signInWithApple = async () => {
		if (Platform.OS === "ios") {
			try {
				const { identityToken } = await signInAsync({
					requestedScopes: [
						AppleAuthenticationScope.EMAIL,
						AppleAuthenticationScope.FULL_NAME,
					],
				});
				// Apple hands back a credential with no token when the sign-in did not
				// actually complete. Posting `undefined` gets a rejection from our own
				// API, which reads to the user as "Apple sign-in is broken".
				if (!identityToken) throw new Error("apple-no-identity-token");
				// Silenced so the refusal is reported once, here, with our own
				// fallback — the shared toast would otherwise fire too and say the
				// same thing twice.
				const raw = await api.fetchJson<unknown>(authEndPoint.social.apple, {
					method: "POST",
					body: { identityToken },
					silentMessage: true,
				});

				// A refusal the server can explain: `{ error, message }`, already
				// translated. Worth showing verbatim — "Apple did not share an email
				// for this sign-in" tells the user what to do next, where a generic
				// "sign-in failed" leaves them retrying the same thing.
				const refusal = raw as { error?: string; message?: string } | null;
				if (refusal?.error) {
					Toast.show({
						type: "error",
						text1:
							refusal.message || i18n.t("screens.signin.appleSignInFailed"),
					});
					return;
				}

				handleSigninSuccess(AuthSchema.parse(raw));
			} catch (error) {
				// Tapping Cancel on Apple's own sheet is not a failure — it is the
				// user saying no, and a red toast for it is just noise.
				if (isAppleCancellation(error)) return;
				// Everything else is said out loud. This used to only reach the
				// console: on a device the button simply stopped, with no error and no
				// sign-in, which is indistinguishable from the app having hung.
				console.error("Apple Sign-In Error:", error);
				Toast.show({
					type: "error",
					text1: i18n.t("screens.signin.appleSignInFailed"),
				});
			}
			return;
		}

		// Web: one tab, start to finish — the same full-page redirect Google uses.
		//
		// `openAuthSessionAsync` opens a second tab in a browser, and Apple sends
		// its answer to that tab. The app instance there took the token and signed
		// in against its own copy of the page, while the tab the user started in
		// sat with its button spinning and no session — two tabs, and the wrong one
		// in front of them. Navigating in place means there is only ever one
		// instance, and the `?token=` effect at the top of this provider finishes
		// the job on the page we come back to.
		if (Platform.OS === "web") {
			const redirectUri = `${window.location.origin}/`;
			window.location.assign(
				`${authEndPoint.social.apple}?redirectUri=${encodeURIComponent(redirectUri)}`,
			);
			return;
		}

		// Android: a Custom Tab, which does hand its result back to the caller.
		const redirectUri = Linking.createURL(pathname);
		const result = await WebBrowser.openAuthSessionAsync(
			`${authEndPoint.social.apple}?redirectUri=${encodeURIComponent(redirectUri)}`,
			redirectUri,
		);
		if (result.type !== "success") return;
		const url = result.url;
		const { queryParams } = Linking.parse(url);
		const token = queryParams!.token as string;
		await fetchSession(token);
	};
	const handleShowAuthModal = useAuthStore(
		(state) => state.handleShowAuthModal,
	);
	return (
		<AuthContext.Provider
			value={{
				token,
				onSigninSuccess,
				state,
				handleSigninSuccess,
				showAuthModal: handleShowAuthModal,
				signInWithApple,
				updateUser,
				patchUser,
				init,
				signOut,
				signInWithGoogle,
				handleEmail,
				resetPassword,
			}}
		>
			{children}
		</AuthContext.Provider>
	);
}

export function useAuth(): AuthContextValue {
	const ctx = useContext(AuthContext);
	if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
	return ctx;
}
