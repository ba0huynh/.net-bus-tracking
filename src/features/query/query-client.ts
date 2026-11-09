import { QueryClient } from "@tanstack/react-query";

/**
 * The one cache for server data read through TanStack Query.
 *
 * `staleTime` is short rather than zero: going back to a screen shows what was
 * last read at once, and only re-reads it when that is more than half a minute
 * old. No retries: `api.fetch` already reports a refusal as a toast, and a
 * retry would show it a second time.
 *
 * On its own, importing nothing of the app's: socket and push handlers reach
 * the cache from outside React, and must not drag the providers in with it.
 */
export const queryClient = new QueryClient({
	defaultOptions: {
		queries: { staleTime: 30_000, retry: false },
		mutations: { retry: 0 },
	},
});
