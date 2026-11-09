import { create } from "zustand";

type DownloadPromptStore = {
	/**
	 * Set when something asked for the prompt by hand — the profile row.
	 *
	 * Kept apart from the timed prompt: a request shows it whatever the snooze
	 * says, and closing it again leaves the snooze alone, so asking to see it
	 * never changes when the automatic one comes back.
	 */
	isRequested: boolean;
	open: () => void;
	close: () => void;
};

export const useDownloadPromptStore = create<DownloadPromptStore>((set) => ({
	isRequested: false,
	open: () => set({ isRequested: true }),
	close: () => set({ isRequested: false }),
}));
