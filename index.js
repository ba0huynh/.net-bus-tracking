// App entry. The splash stays up until fonts and the theme have loaded; the
// root layout hides it. A rejection is ignored: a splash that is already gone
// is not a reason to fail startup.
import * as SplashScreen from "expo-splash-screen";

SplashScreen.preventAutoHideAsync().catch(() => {});
try {
	SplashScreen.setOptions({ duration: 300, fade: true });
} catch {}

import "expo-router/entry";
