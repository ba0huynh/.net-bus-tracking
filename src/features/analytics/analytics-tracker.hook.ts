import { usePathname, useSegments } from "expo-router";
import { useEffect, useRef } from "react";
import { Platform } from "react-native";
import useAuthStore from "@/features/auth/hooks/auth.store";
import { useViewModeStore } from "@/features/view-mode/view-mode.store";
import analytics from "./analytics";

/**
 * Screen views, who is signed in and which side of the app they use, all sent
 * to PostHog. Mounted once, inside the router (it reads the route).
 *
 * Screens are named by their route pattern (`/job/[jobId]`), not the address,
 * so every job's page counts as one screen; the real path goes along as
 * `path`. Expo Router's own navigation container is not reachable from
 * outside, which is why PostHog's navigation autocapture is not used.
 */
export default function useAnalyticsTracker() {
	const segments = useSegments();
	const pathname = usePathname();
	const userId = useAuthStore((s) => s.auth?.user.id ?? null);
	const isIdVerified = useAuthStore((s) => s.auth?.user.isIdVerified ?? null);
	const language = useAuthStore((s) => s.auth?.user.language ?? null);
	const isAuthLoading = useAuthStore((s) => s.isLoading);
	const viewMode = useViewModeStore((s) => s.mode);
	const identifiedRef = useRef<string | null>(null);

	const screenName = `/${segments.join("/")}`;
	useEffect(() => {
		if (!analytics.isEnabled) return;
		analytics.screen(screenName, { path: pathname });
	}, [screenName, pathname]);

	useEffect(() => {
		if (isAuthLoading) return;
		if (userId) {
			analytics.identify(userId, {
				is_id_verified: isIdVerified ?? false,
				language,
				platform: Platform.OS,
			});
			identifiedRef.current = userId;
		} else if (identifiedRef.current) {
			// Only after someone was signed in: a launch with no session is not a
			// sign-out, and resetting there would split a new user's first visit.
			analytics.reset();
			identifiedRef.current = null;
		}
	}, [userId, isIdVerified, language, isAuthLoading]);

	useEffect(() => {
		if (viewMode) analytics.register({ view_mode: viewMode });
	}, [viewMode]);
}
