// Web stand-in for @react-native-google-signin/google-signin.
//
// `hasPlayServices` answers false, which sends auth.context down its existing
// browser flow (the API's Google OAuth page) — the right path on web anyway.

export const GoogleSignin = {
  configure: () => {},
  hasPlayServices: async () => false,
  signIn: async () => ({ type: "cancelled", data: null }),
  signOut: async () => null,
};

export const statusCodes = {};
export const isSuccessResponse = () => false;
