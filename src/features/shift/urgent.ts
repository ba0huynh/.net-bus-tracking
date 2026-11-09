import { useAppLinksStore } from "@/features/init/app-links.store";

/**
 * Whether a shift may be marked urgent — the server's rule (`canBeUrgent`),
 * so the switch is only offered where it would stick: a one-off shift (a
 * series is planned ahead, the opposite of urgent) starting within the window
 * from the `urgent_shift_window_hours` setting, or already running.
 */
export function canBeUrgent({
	startTime,
	endTime,
	recurring,
	windowHours,
}: {
	startTime: Date | string;
	endTime: Date | string;
	recurring: boolean;
	windowHours: number;
}) {
	if (recurring) return false;
	const now = Date.now();
	return (
		new Date(endTime).getTime() > now &&
		new Date(startTime).getTime() <= now + windowHours * 3_600_000
	);
}

/** The window from init — 24 hours until init says otherwise. */
export function useUrgentWindowHours() {
	return useAppLinksStore((state) => state.urgentShiftWindowHours);
}

/**
 * Where a shift in the create form actually starts and ends: the form's date
 * with each time's hour, whole hours, the end rolled to the next day when it
 * is not after the start — as the server builds them.
 */
export function formShiftRange(date: Date, start: Date, end: Date) {
	const startTime = new Date(date);
	startTime.setHours(start.getHours(), 0, 0, 0);
	const endTime = new Date(date);
	endTime.setHours(end.getHours(), 0, 0, 0);
	if (endTime <= startTime) endTime.setDate(endTime.getDate() + 1);
	return { startTime, endTime };
}
