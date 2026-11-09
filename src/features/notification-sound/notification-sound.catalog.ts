import type { AudioSource } from "expo-audio";

export type NotificationSound = {
	/**
	 * Stable id: lowercase letters, digits and underscores, the same as the file
	 * name without its extension. It is what the app tells the server, and the
	 * server has the same list (`common/notification-sounds.ts`).
	 */
	id: string;
	/**
	 * The file name, extension included — what an iOS push names and what an
	 * Android channel is given. Also listed in `app.config.ts` (`sounds`), which
	 * is what puts the file into the native app.
	 */
	file: string;
	/**
	 * English label, and the fallback for a sound whose translation has not
	 * landed yet. Screens show `notificationSoundNameKey` instead.
	 */
	name: string;
	/**
	 * Key under `view:notificationSound.sounds`. Kept separate from `id`, which
	 * is a file name — i18next reads its dots as key separators.
	 */
	nameKey: string;
	source: AudioSource;
};

/**
 * Metro resolves `require` at build time, so bundled sounds cannot be listed by
 * reading the folder — add a row here when a file is added to
 * `assets/sounds/notifications/`.
 */
export const NOTIFICATION_SOUNDS: NotificationSound[] = [
	{
		id: "correct_answer",
		file: "correct_answer.wav",
		name: "Correct Answer",
		nameKey: "correctAnswer",
		source: require("../../../assets/sounds/notifications/correct_answer.wav"),
	},
	{
		id: "message_pop",
		file: "message_pop.wav",
		name: "Message Pop",
		nameKey: "messagePop",
		source: require("../../../assets/sounds/notifications/message_pop.wav"),
	},
	{
		id: "bell",
		file: "bell.wav",
		name: "Bell",
		nameKey: "bell",
		source: require("../../../assets/sounds/notifications/bell.wav"),
	},
	{
		id: "happy_bells",
		file: "happy_bells.wav",
		name: "Happy Bells",
		nameKey: "happyBells",
		source: require("../../../assets/sounds/notifications/happy_bells.wav"),
	},
	{
		id: "magic_ring",
		file: "magic_ring.wav",
		name: "Magic Ring",
		nameKey: "magicRing",
		source: require("../../../assets/sounds/notifications/magic_ring.wav"),
	},
	{
		id: "marimba",
		file: "marimba.wav",
		name: "Marimba",
		nameKey: "marimba",
		source: require("../../../assets/sounds/notifications/marimba.wav"),
	},
	{
		id: "positive",
		file: "positive.wav",
		name: "Positive",
		nameKey: "positive",
		source: require("../../../assets/sounds/notifications/positive.wav"),
	},
];

export const DEFAULT_NOTIFICATION_SOUND_ID = NOTIFICATION_SOUNDS[0]?.id ?? null;

/**
 * The Android channel that plays this sound. A channel's sound cannot be changed
 * once it exists, so each sound has its own, and the server posts a push to the
 * one the device chose (`pushSoundFor` on the server builds the same name).
 */
export const notificationSoundChannelId = (sound: NotificationSound) =>
	`sound-${sound.id}`;

export const findNotificationSound = (id: string | null) =>
	NOTIFICATION_SOUNDS.find((sound) => sound.id === id) ?? null;

/**
 * Translation key for a sound's display name. Namespaced, so it resolves the
 * same whether the caller's `t` is prefixed or bare.
 */
export const notificationSoundNameKey = (sound: NotificationSound) =>
	`view:notificationSound.sounds.${sound.nameKey}`;
