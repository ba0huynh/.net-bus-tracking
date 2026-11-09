import AsyncStorage from "@react-native-async-storage/async-storage";
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import { focusManager } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import Constants from "expo-constants";
import { type ReactNode, useEffect } from "react";
import { AppState, Platform } from "react-native";
import { queryClient } from "./query-client";

const persister = createAsyncStoragePersister({
	storage: AsyncStorage,
	key: "bus-tracking-query-cache",
	throttleTime: 2000,
});

/**
 * Provides the query cache, restored from device storage.
 *
 * Only queries marked `meta.persist` are written out (public routes, stops,
 * timetables) — never the session user, driver or admin data. The cache is
 * thrown away when the app version changes, so a new build never reads an
 * old shape.
 *
 * On a phone, coming back to the app counts as window focus, so whatever is
 * on screen and stale is read again.
 */
export function QueryProvider({ children }: { children: ReactNode }) {
	useEffect(() => {
		if (Platform.OS === "web") return;
		const subscription = AppState.addEventListener("change", (status) =>
			focusManager.setFocused(status === "active"),
		);
		return () => subscription.remove();
	}, []);

	return (
		<PersistQueryClientProvider
			client={queryClient}
			persistOptions={{
				persister,
				maxAge: 24 * 60 * 60 * 1000,
				buster: Constants.expoConfig?.version ?? "1",
				dehydrateOptions: {
					shouldDehydrateQuery: (query) =>
						query.state.status === "success" && query.meta?.persist === true,
				},
			}}
		>
			{children}
		</PersistQueryClientProvider>
	);
}
