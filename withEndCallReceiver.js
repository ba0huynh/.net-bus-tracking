const {
  withDangerousMod,
  withAndroidManifest,
  AndroidConfig,
} = require("expo/config-plugins");
const fs = require("fs");
const path = require("path");

const SOURCE = path.join("native", "android", "EndCallReceiver.kt");
const META_API_URL = "com.jobfling.API_URL";

/**
 * Ships the native receiver that ends a call server-side when the user declines
 * from the Android call notification with the app killed — no JS runs on that
 * path, so it cannot be done from the app code.
 *
 * The `<receiver>` element itself is registered by expo-callkit-telecom's
 * `androidEventReceiver` prop; this plugin only copies the class in and gives it
 * the API url, since native code cannot read EXPO_PUBLIC_* at runtime.
 */
function withReceiverSource(config) {
  return withDangerousMod(config, [
    "android",
    async (config) => {
      const packageName = AndroidConfig.Package.getPackage(config);
      if (!packageName) {
        throw new Error("withEndCallReceiver: android.package is not set");
      }

      const source = path.join(config.modRequest.projectRoot, SOURCE);
      const destination = path.join(
        config.modRequest.platformProjectRoot,
        "app/src/main/java",
        ...packageName.split("."),
        "EndCallReceiver.kt",
      );

      fs.mkdirSync(path.dirname(destination), { recursive: true });
      // Keep the package declaration in step with app.config.ts.
      const contents = fs
        .readFileSync(source, "utf-8")
        .replace(/^package .+$/m, `package ${packageName}`);
      fs.writeFileSync(destination, contents, "utf-8");

      return config;
    },
  ]);
}

function withApiUrlMetaData(config) {
  return withAndroidManifest(config, (config) => {
    const apiUrl = process.env.EXPO_PUBLIC_API_URL;
    if (!apiUrl) {
      // A build without the url still works; the receiver logs and gives up, and
      // the server's ring timeout ends the call instead.
      console.warn(
        "⚠️  withEndCallReceiver: EXPO_PUBLIC_API_URL is unset — killed-app declines will not reach the server.",
      );
      return config;
    }

    const application = AndroidConfig.Manifest.getMainApplicationOrThrow(
      config.modResults,
    );
    AndroidConfig.Manifest.addMetaDataItemToMainApplication(
      application,
      META_API_URL,
      apiUrl,
    );

    return config;
  });
}

module.exports = function withEndCallReceiver(config) {
  return withApiUrlMetaData(withReceiverSource(config));
};
