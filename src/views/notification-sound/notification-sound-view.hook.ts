import { useAudioPlayer } from "expo-audio";
import { useEffect } from "react";
import {
	NOTIFICATION_SOUNDS,
	type NotificationSound,
} from "@/features/notification-sound/notification-sound.catalog";
import { useNotificationSoundStore } from "@/features/notification-sound/notification-sound.store";

export default function useNotificationSoundView() {
	const selectedId = useNotificationSoundStore((state) => state.selectedId);
	// One player reused for every preview — the source is swapped on each tap.
	const player = useAudioPlayer(NOTIFICATION_SOUNDS[0]?.source);

	useEffect(() => {
		useNotificationSoundStore.getState().load();
	}, []);

	/** Previews the sound and makes it the one used for notifications. */
	function handleSelect(sound: NotificationSound) {
		useNotificationSoundStore.getState().select(sound.id);
		player.replace(sound.source);
		player.seekTo(0);
		player.play();
	}

	return { sounds: NOTIFICATION_SOUNDS, selectedId, handleSelect };
}
