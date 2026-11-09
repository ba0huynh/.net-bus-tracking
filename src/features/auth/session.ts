import { useMutation, useQuery } from "@tanstack/react-query";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import i18n from "i18next";
import { Platform } from "react-native";
import env from "@/../env";
import {
	clearCsrfToken,
	isUnauthorized,
	onUnauthorized,
} from "@/api/client";
import { identityApi } from "@/api/endpoints/identity";
import { PRIVATE_KEYS, qk } from "@/api/query-keys";
import type { UpdateMeRequest, User } from "@/api/types";
import { queryClient } from "@/features/query/query-client";
import { hasPermission, hasRole } from "./permissions";

WebBrowser.maybeCompleteAuthSession();

/** Where the backend sends the browser back to after Google sign-in. */
const CALLBACK_PATH = "auth/callback";

async function readMe(): Promise<User | null> {
	try {
		return await identityApi.getMe();
	} catch (error) {
		// Not signed in is an answer, not a failure.
		if (isUnauthorized(error)) return null;
		throw error;
	}
}

/**
 * The signed-in user, from GET /api/v1/me. `null` means a guest: the public
 * screens (map, routes, stops, alerts) work without signing in.
 */
export function useSession() {
	const query = useQuery({
		queryKey: qk.me,
		queryFn: readMe,
		staleTime: 5 * 60 * 1000,
	});
	const user = query.data ?? null;
	return {
		user,
		isSignedIn: !!user,
		/** True only until the first answer; later refetches keep the user. */
		isLoading: query.isPending,
		error: query.error,
		refetch: query.refetch,
		hasPermission: (code: string) => hasPermission(user, code),
		hasRole: (role: string) => hasRole(user, role),
	};
}

function dropPrivateData() {
	clearCsrfToken();
	queryClient.setQueryData(qk.me, null);
	for (const key of PRIVATE_KEYS) {
		if (key === qk.me) continue;
		queryClient.removeQueries({ queryKey: key });
	}
	// Favourites and subscriptions sit under ["me", …].
	queryClient.removeQueries({ queryKey: qk.passenger.favorites });
	queryClient.removeQueries({ queryKey: qk.passenger.subscriptions });
}

let installed = false;
/**
 * A 401 on any request means the cookie session is gone: forget the user and
 * everything that belonged to them. Installed once from the root layout.
 */
export function installSessionHandlers() {
	if (installed) return;
	installed = true;
	onUnauthorized(() => {
		if (queryClient.getQueryData(qk.me)) dropPrivateData();
	});
}

/**
 * Starts Google sign-in (GET /auth/google/start).
 *
 * - Web: the whole page goes to the backend and comes back to /auth/callback
 *   with the session cookie set. Needs the API on the same site, or CORS with
 *   credentials and a SameSite=None cookie.
 * - iOS / Android: opens an auth browser session that returns to
 *   bustracking://auth/callback. NOTE: a cookie set inside that browser is not
 *   shared with the app's own requests, so the backend has to hand the
 *   session back to the app (e.g. a one-time code on the callback URL). The
 *   doc still marks this flow as "to be decided".
 * - Mock API: signs in straight away as a user with every role.
 */
export async function signIn(): Promise<boolean> {
	if (env.USE_MOCK_API) {
		const { setMockSignedIn } = await import("@/api/mock/mock-server");
		await setMockSignedIn(true);
		await queryClient.invalidateQueries({ queryKey: qk.me });
		return true;
	}

	if (Platform.OS === "web") {
		const returnUrl = `${window.location.origin}/${CALLBACK_PATH}`;
		window.location.assign(identityApi.googleStartUrl(returnUrl));
		return false;
	}

	const returnUrl = Linking.createURL(CALLBACK_PATH);
	const result = await WebBrowser.openAuthSessionAsync(
		identityApi.googleStartUrl(returnUrl),
		returnUrl,
	);
	await queryClient.invalidateQueries({ queryKey: qk.me });
	return result.type === "success";
}

/** POST /auth/logout, then forget everything private on this device. */
export async function signOut() {
	try {
		if (env.USE_MOCK_API) {
			const { setMockSignedIn } = await import("@/api/mock/mock-server");
			await setMockSignedIn(false);
		} else {
			await identityApi.logout();
		}
	} catch {
		// Already signed out on the server: still sign out here.
	}
	dropPrivateData();
}

/** PATCH /api/v1/me — send only what changes. */
export function useUpdateMe() {
	return useMutation({
		mutationFn: (body: UpdateMeRequest) => identityApi.updateMe(body),
		onSuccess: (user) => queryClient.setQueryData(qk.me, user),
	});
}

/** Applies the profile's language once it is known. */
export function applyPreferredLanguage(user: User | null) {
	const lang = user?.preferredLanguage?.split("-")[0];
	if (lang && ["vi", "en"].includes(lang) && i18n.language !== lang) {
		void i18n.changeLanguage(lang);
	}
}
