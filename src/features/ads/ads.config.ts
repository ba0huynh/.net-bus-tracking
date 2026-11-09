import { Platform } from "react-native";
import { TestIds } from "react-native-google-mobile-ads";
import { ADMOB_APP_IDS } from "@/../admob.config";
import { isDevelopment } from "@/common/functions/isDevelopment";

/**
 * One banner unit per platform, used wherever `AdBanner` is rendered.
 * From AdMob → Apps → JobFling → Ad units. A null unit renders nothing, so
 * a platform without one simply shows no ads.
 */
const BANNER_UNIT_IDS: { android: string | null; ios: string | null } = {
	// AdMob: "test for home worker view" (JobFling Android, banner).
	android: "ca-app-pub-7867949475748061/8818209119",
	ios: "ca-app-pub-7867949475748061/2284504639",
};

/**
 * Whether this platform has an AdMob app ID at all. False on iOS until one is
 * added to `admob.config.js`, and everything downstream stays inert.
 */
export const isAdsSupported = !!Platform.select({
	android: ADMOB_APP_IDS.android,
	ios: ADMOB_APP_IDS.ios,
	default: null,
});

/**
 * The unit to request, or null if there is nothing to show.
 *
 * Development always gets Google's own test unit: requesting live ads from
 * your own device is the fastest way to have an AdMob account suspended, and
 * an ID pasted into the wrong branch is exactly how that happens.
 */
export function bannerUnitId(): string | null {
	if (__DEV__ || isDevelopment()) return TestIds.ADAPTIVE_BANNER;
	return (
		Platform.select({
			android: BANNER_UNIT_IDS.android,
			ios: BANNER_UNIT_IDS.ios,
			default: null,
		}) ?? null
	);
}
