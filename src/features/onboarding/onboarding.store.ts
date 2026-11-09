import { create } from "zustand";
import analytics from "@/features/analytics/analytics";
import { type ViewMode, ViewModes } from "@/features/view-mode/view-mode.store";
import storageHelper from "@/helpers/storage.helper";

/**
 * Whether the onboarding of each side of the app has been seen on this device.
 *
 * Kept per mode, not once for the app: someone who started as a worker and
 * later switches to hiring has never been shown how hiring works.
 */
const seenKey = (mode: ViewMode) => `onboarding-seen:${mode}`;

type OnboardingStore = {
	seen: Record<ViewMode, boolean>;
	/** False until storage has been read — before that nothing should show. */
	wasLoaded: boolean;
	load: () => Promise<void>;
	markSeen: (mode: ViewMode) => Promise<void>;
};

export const useOnboardingStore = create<OnboardingStore>((set) => ({
	seen: { [ViewModes.Worker]: false, [ViewModes.Employer]: false },
	wasLoaded: false,

	load: async () => {
		const [worker, employer] = await Promise.all([
			storageHelper.get(seenKey(ViewModes.Worker)),
			storageHelper.get(seenKey(ViewModes.Employer)),
		]);
		set({
			seen: {
				[ViewModes.Worker]: worker === "1",
				[ViewModes.Employer]: employer === "1",
			},
			wasLoaded: true,
		});
	},

	markSeen: async (mode) => {
		analytics.capture("onboarding_seen", { mode });
		set((state) => ({ seen: { ...state.seen, [mode]: true } }));
		await storageHelper.set(seenKey(mode), "1");
	},
}));
