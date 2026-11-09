// Web stand-in for react-native-google-mobile-ads — AdMob is native-only.
// `isAdsSupported` is already false on web (no app id for the platform), so
// these are only here to let the ads code bundle.

export const TestIds = { ADAPTIVE_BANNER: "" };
export const BannerAdSize = { LARGE_ANCHORED_ADAPTIVE_BANNER: "" };
export const AdsConsentPrivacyOptionsRequirementStatus = {
  REQUIRED: "REQUIRED",
  NOT_REQUIRED: "NOT_REQUIRED",
  UNKNOWN: "UNKNOWN",
};

const noConsent = {
  canRequestAds: false,
  privacyOptionsRequirementStatus: "NOT_REQUIRED",
};

export const AdsConsent = {
  gatherConsent: async () => noConsent,
  showPrivacyOptionsForm: async () => noConsent,
  getPurposeConsents: async () => "",
};

export const MaxAdContentRating = { G: "G", PG: "PG", T: "T", MA: "MA" };

export const BannerAd = () => null;
export const useForeground = () => {};

export default function mobileAds() {
  return { initialize: async () => [], setRequestConfiguration: async () => {} };
}
