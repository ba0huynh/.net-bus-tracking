import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";

/**
 * Whether the "set up a job alert" banner on the home feed is retired for this
 * account: closed with its ✕, or an alert was saved once. Either way it stays
 * gone — removing the alert later does not bring it back.
 *
 * Kept per user on the device. Only read when the banner would otherwise show
 * (init said the alert still needs setting up), so everyone with an alert never
 * touches storage for it.
 */
const keyFor = (userId: string) => `job-alert-banner-hidden:${userId}`;

type JobAlertBannerStore = {
	/** Whose flag `hidden` is. */
	userId: string | null;
	/** `undefined` until read. */
	hidden: boolean | undefined;
	/** Reads the flag for this user, once. */
	load: (userId: string) => Promise<void>;
	/** Retires the banner for this user, for good. */
	hide: (userId: string) => void;
};

export const useJobAlertBannerStore = create<JobAlertBannerStore>(
	(set, get) => ({
		userId: null,
		hidden: undefined,
		load: async (userId) => {
			if (get().userId === userId && get().hidden !== undefined) return;
			set({ userId, hidden: undefined });
			let hidden = false;
			try {
				hidden = (await AsyncStorage.getItem(keyFor(userId))) === "1";
			} catch {}
			// Signed in as someone else meanwhile: theirs is read separately.
			if (get().userId === userId) set({ hidden });
		},
		hide: (userId) => {
			set({ userId, hidden: true });
			AsyncStorage.setItem(keyFor(userId), "1").catch(() => {});
		},
	}),
);
