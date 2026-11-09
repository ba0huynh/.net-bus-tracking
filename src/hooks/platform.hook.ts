import { Platform } from "react-native";

export default function usePlatform() {
	const os = Platform.OS;
	const isIOS = os === "ios";
	const isWeb = os === "web";
	return { os, isIOS, isWeb };
}
