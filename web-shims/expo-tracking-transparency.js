// Web stand-in for expo-tracking-transparency — App Tracking Transparency is an
// iOS prompt; the package's JS requires its native module at import time, which
// crashed the web app on load. Answers "denied", the conservative reading.

const denied = {
  status: "denied",
  granted: false,
  canAskAgain: false,
  expires: "never",
};

export const PermissionStatus = {
  GRANTED: "granted",
  UNDETERMINED: "undetermined",
  DENIED: "denied",
};

export const requestTrackingPermissionsAsync = async () => denied;
export const getTrackingPermissionsAsync = async () => denied;
export const useTrackingPermissions = () => [denied, async () => denied, async () => denied];
export const isAvailable = () => false;
