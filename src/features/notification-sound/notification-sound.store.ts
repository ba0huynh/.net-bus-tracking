import { create } from "zustand";
import storageHelper from "@/helpers/storage.helper";
import {
	DEFAULT_NOTIFICATION_SOUND_ID,
	findNotificationSound,
} from "./notification-sound.catalog";

const STORAGE_KEY = "notification_sound";

type NotificationSoundStore = {
	selectedId: string | null;
	wasLoaded: boolean;
	load: () => Promise<void>;
	select: (id: string) => Promise<void>;
};

export const useNotificationSoundStore = create<NotificationSoundStore>(
	(set, get) => ({
		selectedId: DEFAULT_NOTIFICATION_SOUND_ID,
		wasLoaded: false,
		load: async () => {
			if (get().wasLoaded) return;
			const stored = await storageHelper.get(STORAGE_KEY);
			set({
				// An id from an older catalog (the sound's file was renamed) is
				// not a choice any more.
				selectedId: findNotificationSound(stored)
					? stored
					: DEFAULT_NOTIFICATION_SOUND_ID,
				wasLoaded: true,
			});
		},
		select: async (id) => {
			set({ selectedId: id });
			await storageHelper.set(STORAGE_KEY, id);
		},
	}),
);
