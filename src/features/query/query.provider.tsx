import { focusManager, QueryClientProvider } from "@tanstack/react-query";
import { useEffect, useRef } from "react";
import { AppState, Platform } from "react-native";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { queryClient } from "./query-client";

/**
 * Provides the query cache to the app. Sits inside AuthProvider.
 *
 * Two things React Native does not do by itself:
 * - coming back to the app counts as "focus", so stale data on screen is
 *   re-read — a browser reports that through window events, a phone through
 *   AppState;
 * - the cache is thrown away when the signed-in user changes, so one
 *   account's shifts or jobs are never shown to the next one on the same
 *   device.
 */
export function QueryProvider({ children }: { children: React.ReactNode }) {
	const {
		state: { auth, isLoading },
	} = useAuth();
	const userId = auth?.user.id ?? null;
	// Undefined until the stored session has been read: who is signed in is not
	// known before that, so the first answer is not a change of user.
	const previousUserId = useRef<string | null | undefined>(undefined);

	useEffect(() => {
		if (Platform.OS === "web") return;
		const subscription = AppState.addEventListener("change", (status) =>
			focusManager.setFocused(status === "active"),
		);
		return () => subscription.remove();
	}, []);

	useEffect(() => {
		if (isLoading) return;
		const previous = previousUserId.current;
		previousUserId.current = userId;
		// Start-up: requests already wait for the session (see `api.ts`), so what
		// a deep-linked screen asked for meanwhile was read as this user.
		if (previous === undefined || previous === userId) return;
		// Not `clear()`: that deletes queries out from under the screens showing
		// them, and they wait for ever. What no screen is using is dropped; what
		// is on screen goes back to loading and is read again as the new user.
		queryClient.removeQueries({ type: "inactive" });
		queryClient.resetQueries();
	}, [userId, isLoading]);

	return (
		<QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
	);
}
