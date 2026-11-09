// Web stand-in for @codemagic/react-native-patch — over-the-air updates replace
// the JS bundle inside an installed app, and the web build is simply the
// hosted site, so there is nothing to update. The package asks for its native
// module as soon as it is imported, which crashed the web app on load.

export const InstallMode = {
  IMMEDIATE: "IMMEDIATE",
  ON_NEXT_RESTART: "ON_NEXT_RESTART",
  ON_NEXT_RESUME: "ON_NEXT_RESUME",
  ON_NEXT_SUSPEND: "ON_NEXT_SUSPEND",
};

export const CheckFrequency = {
  ON_APP_START: "ON_APP_START",
  ON_APP_RESUME: "ON_APP_RESUME",
};

export const sync = async () => "up-to-date";
export const notifyAppReady = async () => {};
export const checkForUpdate = async () => null;
