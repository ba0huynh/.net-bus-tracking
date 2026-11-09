import { create } from "zustand";

/**
 * Replies to report threads that arrived or were sent since the report list
 * was loaded, so the "N replies" row under a report stays right while its
 * thread is open on another screen.
 *
 * Counted by message id, so the same message seen twice (the open thread and
 * the row both hear the socket) is counted once.
 */
type ReportThreadCountState = {
	extra: Record<string, number>;
	seen: Set<string>;
	/** A message that is new to the thread: sent here, or received live. */
	noteNew: (reportId: string, messageId: string) => void;
	/** The list was re-read and its count already includes everything. */
	reset: (reportId: string) => void;
};

export const useReportThreadCounts = create<ReportThreadCountState>(
	(set, get) => ({
		extra: {},
		seen: new Set(),
		noteNew: (reportId, messageId) => {
			const { seen } = get();
			if (seen.has(messageId)) return;
			seen.add(messageId);
			set((state) => ({
				extra: { ...state.extra, [reportId]: (state.extra[reportId] ?? 0) + 1 },
			}));
		},
		reset: (reportId) =>
			set((state) => {
				if (!state.extra[reportId]) return state;
				const { [reportId]: _, ...rest } = state.extra;
				return { extra: rest };
			}),
	}),
);
