const { withProjectBuildGradle } = require('expo/config-plugins');

// Expo SDK 58 builds with Android Gradle Plugin 9, which turns BuildConfig off for
// library modules by default. MapLibre, datetimepicker, Google Sign-In and Lottie
// still declare a buildConfigField, so Gradle stops while configuring them with
// "defaultConfig contains custom BuildConfig fields, but the feature is disabled".
// Turning it back on for every library module covers them all; drop this once
// those libraries enable it themselves.
const MARKER = '// withLibraryBuildConfig';
const BLOCK = `
${MARKER}
subprojects { project ->
  project.plugins.withId('com.android.library') {
    project.android.buildFeatures.buildConfig = true
  }
}
`;

module.exports = function withLibraryBuildConfig(config) {
  return withProjectBuildGradle(config, (config) => {
    if (!config.modResults.contents.includes(MARKER)) {
      config.modResults.contents += BLOCK;
    }
    return config;
  });
};
