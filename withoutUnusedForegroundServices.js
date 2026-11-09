const { withAndroidManifest } = require("expo/config-plugins");

/**
 * Foreground-service permissions that libraries declare but JobFling never uses.
 *
 * Google Play makes every declared foreground-service permission justify itself
 * with a use case (and often a video), so shipping ones the app has no feature
 * for is a rejection waiting to happen. They are removed from the merged
 * manifest with `tools:node="remove"`, which strips them even when they come
 * from a library's own manifest or AAR — a plain omission would not.
 *
 * - MEDIA_PLAYBACK: background audio. `expo-audio` only previews notification
 *   sounds with the app open (its background playback is also switched off in
 *   app.config.ts).
 * - MEDIA_PROJECTION: screen sharing, from Agora's `full-screen-sharing` SDK
 *   and the LiveKit WebRTC module under expo-callkit-telecom. There is no
 *   screen sharing in the app.
 *
 * FOREGROUND_SERVICE_PHONE_CALL is deliberately kept: in-app voice calls use it.
 */
const UNUSED_PERMISSIONS = [
  "android.permission.FOREGROUND_SERVICE_MEDIA_PLAYBACK",
  "android.permission.FOREGROUND_SERVICE_MEDIA_PROJECTION",
];

module.exports = function withoutUnusedForegroundServices(config) {
  return withAndroidManifest(config, (config) => {
    const manifest = config.modResults.manifest;

    // `tools:node` needs the tools namespace on the root element.
    manifest.$ = manifest.$ ?? {};
    manifest.$["xmlns:tools"] = "http://schemas.android.com/tools";

    const permissions = (manifest["uses-permission"] ?? []).filter(
      (p) => !UNUSED_PERMISSIONS.includes(p.$?.["android:name"]),
    );
    for (const name of UNUSED_PERMISSIONS) {
      permissions.push({
        $: { "android:name": name, "tools:node": "remove" },
      });
    }
    manifest["uses-permission"] = permissions;

    return config;
  });
};
