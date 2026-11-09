import { create } from "zustand";
import analytics from "@/features/analytics/analytics";
import storageHelper from "@/helpers/storage.helper";

export const VIEW_MODE_KEY = "view";

export const ViewModes = {
	Worker: "worker",
	Employer: "employer",
} as const;

export type ViewMode = (typeof ViewModes)[keyof typeof ViewModes];

type ViewModeStore = {
	/** null means the user has not picked yet, which is what shows the chooser. */
	mode: ViewMode | null;
	wasLoaded: boolean;
	load: () => Promise<ViewMode | null>;
	select: (mode: ViewMode) => Promise<void>;
};

export const useViewModeStore = create<ViewModeStore>((set) => ({
	mode: null,
	wasLoaded: false,

	load: async () => {
		const stored = await storageHelper.get(VIEW_MODE_KEY);
		// Anything unrecognised counts as unset. Worker mode used to be stored
		// as the *absence* of this key, so existing worker installs land on the
		// chooser once rather than being stranded on a view they never picked.
		const mode =
			stored === ViewModes.Employer || stored === ViewModes.Worker
				? stored
				: null;
		set({ mode, wasLoaded: true });
		return mode;
	},

	select: async (mode) => {
		set({ mode });
		analytics.capture("view_mode_selected", { mode });
		await storageHelper.set(VIEW_MODE_KEY, mode);
	},
}));
