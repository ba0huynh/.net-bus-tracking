/**
 * AdMob application IDs.
 *
 * These are public values — they end up in the Android manifest and the iOS
 * `Info.plist` of every shipped build — so they live in source rather than in
 * `.env`, which is gitignored and would leave a fresh clone or an EAS build
 * silently unconfigured.
 *
 * Plain CommonJS with a sibling `.d.ts` on purpose: `app.config.ts` is loaded
 * by Node, which transpiles that one file and then plain-`require`s whatever it
 * imports, so a `.ts` module here would not resolve. Keep it import-free.
 *
 * These are *application* IDs (`~` separator). Ad unit IDs (`/`) live in
 * `src/features/ads/ads.config.ts`.
 */
const ADMOB_APP_IDS = {
  android: "ca-app-pub-7867949475748061~6286365453",

  /**
   * TODO: paste the iOS app ID from AdMob → Apps → JobFling (iOS) → App settings.
   *
   * Deliberately null rather than a placeholder: iOS reads
   * `GADApplicationIdentifier` when the Google SDK starts and **crashes the app
   * on launch** if it is missing or malformed. Null omits the key and switches
   * ads off on iOS, which is survivable; a fake ID is not.
   */
  ios: "ca-app-pub-7867949475748061~8424630903",
};

module.exports = { ADMOB_APP_IDS };
