import { usePathname } from "expo-router";
import { useEffect, useState } from "react";
import { Platform } from "react-native";
import { useOnboardingStore } from "@/features/onboarding/onboarding.store";
import useViewMode from "@/features/view-mode/view-mode.hook";
import {
	useViewModeStore,
	type ViewMode,
} from "@/features/view-mode/view-mode.store";

/** The worker home and the employer home. */
const HOME_PATHS = new Set(["/", "/employer"]);

export default function useViewModeSelectView() {
	const { selectMode } = useViewMode();
	const mode = useViewModeStore((state) => state.mode);
	const wasLoaded = useViewModeStore((state) => state.wasLoaded);
	const seen = useOnboardingStore((state) => state.seen);
	const onboardingLoaded = useOnboardingStore((state) => state.wasLoaded);
	const pathname = usePathname();

	useEffect(() => {
		void useOnboardingStore.getState().load();
	}, []);

	// Gated on wasLoaded as well as mode: before the read every start would
	// flash the chooser.
	const isNeeded = wasLoaded && !mode;

	// The onboarding of the side now in use, the first time it is used — after
	// the first choice and after a later switch alike, since both land here
	// with a new mode. On the web only on a home page: someone reading a job
	// they followed a link to is not interrupted, and gets it on their next
	// visit to a home page.
	const isOnHome =
		Platform.OS !== "web" ||
		HOME_PATHS.has(pathname.replace(/\/+$/, "") || "/");
	const onboardingMode: ViewMode | null =
		mode && onboardingLoaded && !seen[mode] && isOnHome ? mode : null;

	// Which card was tapped, so it can show a spinner while its init request
	// runs and the other one cannot be tapped underneath.
	const [pending, setPending] = useState<ViewMode | null>(null);

	async function handleSelect(mode: ViewMode) {
		if (pending) return;
		setPending(mode);
		try {
			await selectMode(mode);
		} finally {
			setPending(null);
		}
	}

	function finishOnboarding() {
		if (onboardingMode)
			void useOnboardingStore.getState().markSeen(onboardingMode);
	}

	return { isNeeded, pending, handleSelect, onboardingMode, finishOnboarding };
}
