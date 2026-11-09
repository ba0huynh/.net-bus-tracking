import {
	getTrackingPermissionsAsync,
	requestTrackingPermissionsAsync,
} from "expo-tracking-transparency";
import { AppState, Platform } from "react-native";
import mobileAds, {
	AdsConsent,
	AdsConsentPrivacyOptionsRequirementStatus,
	MaxAdContentRating,
} from "react-native-google-mobile-ads";
import { create } from "zustand";
import { isAdsSupported } from "@/features/ads/ads.config";

type AdsStore = {
	/** The SDK has started. Nothing may be requested before this is true. */
	isInitialized: boolean;
	isInitializing: boolean;
	/**
	 * UMP's verdict: consent was obtained, or none was needed. False means we
	 * must not request ads at all — not that we should fall back to unpersonalised
	 * ones.
	 */
	canRequestAds: boolean;
	/**
	 * Ask for unpersonalised ads only. Set when the user declined tracking (iOS
	 * ATT) or withheld the TCF purpose that personalisation depends on.
	 */
	nonPersonalizedOnly: boolean;
	/**
	 * EEA and some US states require a way back into the consent form after the
	 * first prompt. Drives whether the privacy row appears in settings.
	 */
	canShowPrivacyOptions: boolean;
	initialize: () => Promise<void>;
	/** Reopens the UMP form, then re-reads what the user chose. */
	showPrivacyOptions: () => Promise<void>;
};

/**
 * Whether personalised ads are permitted, read off the TCF purpose consents.
 *
 * An empty string means the user is not in a regulated region and no TCF
 * string exists — personalisation is fine. Otherwise purpose 1 ("store and/or
 * access information on a device") is the one personalisation depends on.
 */
async function hasPersonalizationConsent() {
	try {
		const purposes = await AdsConsent.getPurposeConsents();
		return purposes.length === 0 || purposes[0] === "1";
	} catch {
		// Unknown, so assume the stricter answer.
		return false;
	}
}

/**
 * Starts the SDK with JobFling's content limits applied to every request.
 *
 * PG at most: no Teen or Mature (18+) ads — job seekers here include students,
 * and adult ads beside job listings read as the app's own. Set before
 * initialize(), so not even the first request goes out without it. The AdMob
 * console's Blocking controls (sensitive categories) add to this; they do not
 * replace it.
 */
async function startSdk() {
	await mobileAds().setRequestConfiguration({
		maxAdContentRating: MaxAdContentRating.PG,
	});
	return mobileAds().initialize();
}

/** Resolves once the app is in the foreground and active. */
function whenAppActive() {
	if (AppState.currentState === "active") return Promise.resolve();
	return new Promise<void>((resolve) => {
		const sub = AppState.addEventListener("change", (state) => {
			if (state !== "active") return;
			sub.remove();
			resolve();
		});
	});
}

/**
 * Shows the App Tracking Transparency prompt, if it has not been answered.
 *
 * iOS drops the request without a word unless the app is active: asked while
 * the splash was still fading, or straight after the consent form closed, it
 * came back "not determined" and nothing appeared — which is what App Review
 * saw. So it waits for the active state and gives the previous screen a
 * moment to finish animating away.
 */
async function requestTrackingPermission() {
	if (Platform.OS !== "ios") return;
	try {
		const { status } = await getTrackingPermissionsAsync();
		if (status !== "undetermined") return;
		await whenAppActive();
		await new Promise((resolve) => setTimeout(resolve, 600));
		await requestTrackingPermissionsAsync();
	} catch {
		// A refusal or a failure both mean unpersonalised ads, not no ads.
	}
}

export const useAdsStore = create<AdsStore>((set, get) => ({
	isInitialized: false,
	isInitializing: false,
	canRequestAds: false,
	nonPersonalizedOnly: true,
	canShowPrivacyOptions: false,

	initialize: async () => {
		if (!isAdsSupported) return;
		const { isInitialized, isInitializing } = get();
		if (isInitialized || isInitializing) return;
		set({ isInitializing: true });

		try {
			// Order matters and is Google's: the UMP form first, then ATT, then the
			// SDK. Starting the SDK before consent is what breaks GDPR compliance,
			// and showing ATT first makes the two prompts read as one confusing pair.
			// A consent failure (offline, no form configured) must not skip the ATT
			// prompt below: before, the throw jumped straight to the catch and the
			// prompt never showed.
			const consent = await AdsConsent.gatherConsent().catch((error) => {
				if (__DEV__) console.log("[Ads] consent failed:", error);
				return null;
			});
			if (__DEV__) console.log("[Ads] consent:", consent);

			// Its own prompt, separate from UMP, and iOS-only. Before the SDK starts,
			// so nothing that could track is collected until it is answered.
			await requestTrackingPermission();

			if (!consent) {
				// Dev only: a consent failure (most often no UMP message published in
				// AdMob → Privacy & messaging yet) still starts the SDK, limited to
				// non-personalised ads. Dev builds only ever request Google's test
				// unit, so this cannot serve a real ad without consent. Release builds
				// keep the strict path: no consent, no ads.
				if (__DEV__) {
					await startSdk();
					set({
						canRequestAds: true,
						nonPersonalizedOnly: true,
						isInitialized: true,
					});
					return;
				}
				set({ canRequestAds: false });
				return;
			}

			set({
				canRequestAds: consent.canRequestAds,
				canShowPrivacyOptions:
					consent.privacyOptionsRequirementStatus ===
					AdsConsentPrivacyOptionsRequirementStatus.REQUIRED,
			});

			if (!consent.canRequestAds) return;

			const [personalized] = await Promise.all([
				hasPersonalizationConsent(),
				startSdk(),
			]);
			if (__DEV__)
				console.log("[Ads] SDK initialised, personalised:", personalized);
			set({ isInitialized: true, nonPersonalizedOnly: !personalized });
		} catch (error) {
			if (__DEV__) console.log("[Ads] initialise failed:", error);
			// A consent or SDK failure means no ads this session; the app itself is
			// unaffected, so there is nothing to tell the user.
			set({ canRequestAds: false });
		} finally {
			set({ isInitializing: false });
		}
	},

	showPrivacyOptions: async () => {
		try {
			const consent = await AdsConsent.showPrivacyOptionsForm();
			set({
				canRequestAds: consent.canRequestAds,
				nonPersonalizedOnly: !(await hasPersonalizationConsent()),
				canShowPrivacyOptions:
					consent.privacyOptionsRequirementStatus ===
					AdsConsentPrivacyOptionsRequirementStatus.REQUIRED,
			});
			// Consent may have been granted for the first time here, so the SDK gets
			// its chance to start if it never did.
			if (consent.canRequestAds && !get().isInitialized) {
				await startSdk();
				set({ isInitialized: true });
			}
		} catch {
			// The form failing to open leaves the previous choice standing.
		}
	},
}));
