/**
 * Calls this device has already torn down, remembered for a short while.
 *
 * Deliberately import-free: both `callkit.ts` and `end-call-push.ts` need it,
 * and they already import each other in one direction.
 *
 * Two separate problems are solved here, and they are not the same thing:
 *
 * 1. A hangup can arrive *before* the ring it cancels. The socket path waits a
 *    beat for the VoIP push to report the ring first, and a caller who cancels
 *    inside that window would otherwise have the ring appear after the call was
 *    already over.
 * 2. Ending a system call makes the OS emit `CallEndedEvent`. That is our own
 *    echo, and acting on it as though the far side hung up would tear down
 *    whatever call is on screen — including a redial placed moments later.
 */

/** Long enough to cover the ring grace period and a slow teardown. */
const MEMORY_MS = 60_000;

/** Ids of calls that were ended before, or instead of, ringing. */
const cancelledCalls = new Map<string, number>();

/** System call ids this device ended itself, whose events are its own echo. */
const selfEndedCallIds = new Map<string, number>();

function remember(store: Map<string, number>, key?: string | null) {
	if (!key) return;
	store.set(key, Date.now());
	// Cheap sweep on write — these maps see a handful of entries per session.
	for (const [id, at] of store) {
		if (Date.now() - at > MEMORY_MS) store.delete(id);
	}
}

function recallsRecently(store: Map<string, number>, key?: string | null) {
	if (!key) return false;
	const at = store.get(key);
	if (!at) return false;
	if (Date.now() - at > MEMORY_MS) {
		store.delete(key);
		return false;
	}
	return true;
}

/**
 * Records that a call is over, keyed by whatever ids we have for it.
 *
 * Called on every teardown path, so a ring still waiting to be reported can
 * check whether it is already stale before it reaches the OS.
 */
export function markCallCancelled(ids: {
	serverCallId?: string | null;
	chatId?: string | null;
}) {
	remember(cancelledCalls, ids.serverCallId);
	remember(cancelledCalls, ids.chatId);
}

/** True when this call was torn down before the ring got out. */
export function wasCallCancelled(ids: {
	serverCallId?: string | null;
	chatId?: string | null;
}) {
	return (
		recallsRecently(cancelledCalls, ids.serverCallId) ||
		recallsRecently(cancelledCalls, ids.chatId)
	);
}

/** Records a system call id this device is ending, so its event is ignored. */
export function markSelfEnded(callId?: string | null) {
	remember(selfEndedCallIds, callId);
}

/** True when the ended event for this call id came from our own teardown. */
export function wasSelfEnded(callId?: string | null) {
	return recallsRecently(selfEndedCallIds, callId);
}
