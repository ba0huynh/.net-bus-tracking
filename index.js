// App entry.
//
// The hangup task has to be defined here rather than from a route: when a call
// is cancelled while the app is killed, Android boots a headless JS context and
// looks for the task immediately. No screen is ever rendered, so anything
// registered from a layout or a component does not exist yet and the push is
// dropped.
import "./src/features/call/end-call-task";

// Same reasoning for the CallKit/Telecom "call ended" event: answering or
// declining from a push starts the app cold, and a listener attached from a
// React effect does not exist yet when the user hangs up seconds later.
import { registerCallEndedListener } from "./src/features/call/call-ended-listener";

registerCallEndedListener();

// Held here, at the earliest point that always runs, and released by
// InitProvider once it knows which view to show. A rejection is ignored: the
// splash having already gone is not a reason to fail startup.
import * as SplashScreen from "expo-splash-screen";

SplashScreen.preventAutoHideAsync().catch(() => {});
// Fade out rather than cut. Android fades by default; iOS does not, and the
// splash vanishing in one frame is what made the first screen "pop" in.
// Not available in Expo Go — only in dev and production builds.
try {
	SplashScreen.setOptions({ duration: 350, fade: true });
} catch {}

import "expo-router/entry";
