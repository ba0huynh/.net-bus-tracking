import { MutationCache, QueryClient } from "@tanstack/react-query";
import i18n from "i18next";
import Toast from "react-native-toast-message";
import { errorMessage, isApiError } from "@/api/client";

declare module "@tanstack/react-query" {
	interface Register {
		queryMeta: {
			/** Saved to device storage so the next launch shows it at once. */
			persist?: boolean;
		};
		mutationMeta: {
			/** i18n key of a toast shown when the mutation succeeds. */
			successMessage?: string;
			/** The screen shows the error itself; no toast. */
			silentError?: boolean;
		};
	}
}

/**
 * The one cache for server data.
 *
 * - Reads are fresh for 30s by default; slow-changing public data (routes,
 *   stops, timetables) sets a longer staleTime and `meta.persist`, so it is
 *   on screen instantly at launch and works offline.
 * - A refused request (4xx) is not retried: retrying a 403 or 422 only
 *   repeats the answer. Network failures are retried twice.
 * - A failed write shows its problem `detail` as a toast unless the screen
 *   handles it (`meta.silentError`).
 */
export const queryClient = new QueryClient({
	defaultOptions: {
		queries: {
			staleTime: 30_000,
			gcTime: 24 * 60 * 60 * 1000,
			retry: (failureCount, error) =>
				!(isApiError(error) && error.status < 500) && failureCount < 2,
		},
		mutations: { retry: 0 },
	},
	mutationCache: new MutationCache({
		onError: (error, _vars, _ctx, mutation) => {
			if (mutation.meta?.silentError) return;
			Toast.show({
				type: "error",
				text1: i18n.t("errors.actionFailed"),
				text2: errorMessage(error, i18n.t("errors.generic")),
			});
		},
		onSuccess: (_data, _vars, _ctx, mutation) => {
			const key = mutation.meta?.successMessage;
			if (key) Toast.show({ type: "success", text1: i18n.t(key) });
		},
	}),
});
