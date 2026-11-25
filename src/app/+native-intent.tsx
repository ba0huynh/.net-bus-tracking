import { NATIVE_GOOGLE_CALLBACK } from "@/features/auth/callback-url";

export function redirectSystemPath({ path }: { path: string }) {
	// The open browser session receives this link separately from Expo Router.
	return path.split("?")[0] === NATIVE_GOOGLE_CALLBACK ? null : path;
}
