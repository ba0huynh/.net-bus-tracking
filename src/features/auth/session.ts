import { useMutation, useQuery } from "@tanstack/react-query";
import * as Crypto from "expo-crypto";
import * as Linking from "expo-linking";
import * as WebBrowser from "expo-web-browser";
import { Platform } from "react-native";
import { clearCsrfToken, isUnauthorized, onUnauthorized } from "@/api/client";
import { identityApi } from "@/api/endpoints/identity";
import { PRIVATE_KEYS, qk } from "@/api/query-keys";
import type { UpdateMeRequest, User } from "@/api/types";
import { queryClient } from "@/features/query/query-client";
import i18n from "@/i18n";
import { NATIVE_GOOGLE_CALLBACK } from "./callback-url";
import { hasPermission, hasRole } from "./permissions";

WebBrowser.maybeCompleteAuthSession();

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
 * - Web: navigate through Google via the API, then return to the app.
 * - iOS / Android: exchange the browser's one-time code for a session cookie
 *   in the app's network client.
 */
export async function signIn(): Promise<boolean> {
	if (Platform.OS === "web") {
		const startUrl = new URL(
			identityApi.googleStartUrl("/"),
			window.location.href,
		);
		if (startUrl.origin !== window.location.origin) {
			startUrl.searchParams.set("returnUrl", `${window.location.origin}/`);
		}
		window.location.assign(startUrl.href);
		return false;
	}

	const random = await Crypto.getRandomBytesAsync(32);
	const verifier = Array.from(random, (byte) =>
		byte.toString(16).padStart(2, "0"),
	).join("");
	const digest = await Crypto.digestStringAsync(
		Crypto.CryptoDigestAlgorithm.SHA256,
		verifier,
		{ encoding: Crypto.CryptoEncoding.BASE64 },
	);
	const challenge = digest
		.replace(/\+/g, "-")
		.replace(/\//g, "_")
		.replace(/=+$/, "");
	const result = await WebBrowser.openAuthSessionAsync(
		identityApi.googleStartUrl(NATIVE_GOOGLE_CALLBACK, challenge),
		NATIVE_GOOGLE_CALLBACK,
	);
	if (result.type !== "success") return false;

	const code = Linking.parse(result.url).queryParams?.code;
	if (
		!result.url.startsWith(`${NATIVE_GOOGLE_CALLBACK}?`) ||
		typeof code !== "string" ||
		!code
	) {
		throw new Error(i18n.t("auth.invalidCallback"));
	}

	await identityApi.exchangeNativeGoogleCode(code, verifier);
	clearCsrfToken();
	await queryClient.cancelQueries({ queryKey: qk.me });
	await queryClient.fetchQuery({
		queryKey: qk.me,
		queryFn: identityApi.getMe,
		staleTime: 0,
	});
	return true;
}

/** POST /auth/logout, then forget everything private on this device. */
export async function signOut() {
	try {
		await identityApi.logout();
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
