import { create } from "zustand";

type AppLinksStore = {
	/**
	 * The hosted web build of the app — from init, which runs signed in or not,
	 * so it is there for anyone who shares a job. Null until init answers, or
	 * when the server has none set.
	 */
	webAppUrl: string | null;
	/** The public website, from the `website_url` business setting. */
	websiteUrl: string | null;
	/** The page listing both stores, from the `app_download_url` business setting. */
	appDownloadUrl: string | null;
	/** Web build only: when to suggest installing the app. Null when off. */
	downloadPrompt: { delaySeconds: number; ios: string; android: string } | null;
	/** Support email and hotline for the contact screen. Null when unset. */
	supportEmail: string | null;
	supportHotline: string | null;
	/** Hours before its start a shift may be marked urgent (`urgent_shift_window_hours`). */
	urgentShiftWindowHours: number;
	/**
	 * The picture for an account with no photo, from init. The server already
	 * fills it in for the accounts it sends; this is for the few images the app
	 * has no address for at all. Null until init answers.
	 */
	defaultAvatarUrl: string | null;
};

export const useAppLinksStore = create<AppLinksStore>(() => ({
	webAppUrl: null,
	websiteUrl: null,
	appDownloadUrl: null,
	downloadPrompt: null,
	supportEmail: null,
	supportHotline: null,
	urgentShiftWindowHours: 24,
	defaultAvatarUrl: null,
}));
