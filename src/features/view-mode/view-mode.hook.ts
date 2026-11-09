import { router } from "expo-router";
import { useInit } from "@/features/init/init.context";
import { useViewModeStore, type ViewMode, ViewModes } from "./view-mode.store";

/**
 * Picking a view is three steps that always go together: remember the choice,
 * move to that side of the app, and run its init once. Both the first-run
 * chooser and the profile switch go through here so they cannot drift apart.
 */
export default function useViewMode() {
	const mode = useViewModeStore((state) => state.mode);
	const { wasInit, handleInitForMode } = useInit();

	async function selectMode(next: ViewMode) {
		await useViewModeStore.getState().select(next);

		const isEmployerNext = next === ViewModes.Employer;
		if (router.canDismiss()) router.dismissAll();
		router.replace(isEmployerNext ? "/employer" : "/");

		// handleInitForMode reads the session off storage, so this works on a
		// first run where auth has not been loaded yet.
		const alreadyLoaded = isEmployerNext ? wasInit.employer : wasInit.worker;
		if (!alreadyLoaded) await handleInitForMode(next);
	}

	return {
		mode,
		isEmployer: mode === ViewModes.Employer,
		selectMode,
	};
}
