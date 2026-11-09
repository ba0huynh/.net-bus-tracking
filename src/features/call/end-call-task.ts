import * as Notifications from "expo-notifications";
import * as TaskManager from "expo-task-manager";
import { handleEndCallPush } from "./end-call-push";

const END_CALL_TASK = "END_CALL_PUSH";

/**
 * Runs at module scope on purpose. When Android boots a headless JS context for
 * the hangup data message, the OS looks for this task immediately — defining it
 * inside a component would be too late and the push would be lost.
 */
TaskManager.defineTask(END_CALL_TASK, async ({ data, error }) => {
	if (error) return;
	// The shape differs between the Android data-message path and the iOS
	// content-available path; both nest the payload somewhere under `data`.
	const payload =
		(data as any)?.notification?.data ?? (data as any)?.data ?? data;
	await handleEndCallPush(payload);
});

Notifications.registerTaskAsync(END_CALL_TASK).catch((error) => {
	console.warn("[call] could not register the end-call task", error);
});
