import Toast from "react-native-toast-message";
import type { UndoToastProps } from "@/components/toast-config";
import JobApi from "@/features/job/api/job.api";
import ShiftApi from "@/features/shift/api/shift.api";
import i18n from "@/i18n";
import type { JobSearchType } from "./search.type";
import { useJobSearchStore } from "./search-job.store";
import { useShiftStore } from "./search-shift.store";

/**
 * Dismissing a job or one of its shifts from the worker's own feed.
 *
 * Hiding is not an exit: it changes nothing about their application and the
 * employer is never told. See `docs/hide-job-shift.md`.
 *
 * Both are optimistic, because the server answer would only ever say "yes" and
 * a card that lingers for a round trip reads as a tap that missed. What makes
 * that safe is the undo snackbar: a hidden job is gone from search, so without
 * one the only way back is the job detail screen the worker has to find first.
 */
const UNDO_VISIBILITY_MS = 6000;

const showUndoToast = (text1: string, onUndo: () => void) => {
	Toast.show({
		type: "undo",
		text1,
		visibilityTime: UNDO_VISIBILITY_MS,
		props: {
			actionLabel: i18n.t("jobCard.hide.undo"),
			onUndo,
		} satisfies UndoToastProps,
	});
};

/** Puts a removed card back where it was, rather than at the end of the list. */
const restoreJob = (job: JobSearchType, index: number) => {
	const { jobSearch } = useJobSearchStore.getState();
	if (jobSearch.some((j) => j.id === job.id)) return;
	const next = [...jobSearch];
	next.splice(Math.min(index, next.length), 0, job);
	useJobSearchStore.setState({ jobSearch: next });
};

export async function hideJob({
	job,
	token,
}: {
	job: JobSearchType;
	token: string;
}) {
	const { jobSearch } = useJobSearchStore.getState();
	const index = jobSearch.findIndex((j) => j.id === job.id);
	useJobSearchStore.setState({
		jobSearch: jobSearch.filter((j) => j.id !== job.id),
	});

	const undo = async () => {
		restoreJob(job, index);
		await JobApi.setHidden({ jobId: job.id, token, hidden: false });
	};

	try {
		if (!(await JobApi.setHidden({ jobId: job.id, token, hidden: true }))) {
			restoreJob(job, index);
			return;
		}
	} catch {
		restoreJob(job, index);
		return;
	}

	showUndoToast(i18n.t("jobCard.hide.jobHidden"), undo);
}

/**
 * Hides one shift. The job keeps its place unless that was its last matching
 * shift, which is when search drops the job too — mirrored here so the list
 * does not keep a card the next search would not return.
 */
export async function hideShift({
	job,
	shiftId,
	token,
}: {
	job: JobSearchType;
	shiftId: string;
	token: string;
}) {
	const { jobSearch } = useJobSearchStore.getState();
	const index = jobSearch.findIndex((j) => j.id === job.id);
	const remaining = job.shifts.filter((s) => s.id !== shiftId);
	const cached = useShiftStore.getState().cachedShifts[job.id];

	const apply = (shifts: JobSearchType["shifts"]) => {
		if (shifts.length === 0) {
			useJobSearchStore.setState({
				jobSearch: useJobSearchStore
					.getState()
					.jobSearch.filter((j) => j.id !== job.id),
			});
			return;
		}
		restoreJob(job, index);
		useJobSearchStore.setState({
			jobSearch: useJobSearchStore
				.getState()
				.jobSearch.map((j) => (j.id === job.id ? { ...j, shifts } : j)),
		});
	};

	apply(remaining);
	// The modal reads its rows from here, not from the card, so the hidden row
	// has to leave both or it stays on screen under an already-updated card.
	useShiftStore.setState((state) => ({
		cachedShifts: {
			...state.cachedShifts,
			[job.id]: (state.cachedShifts[job.id] ?? []).filter(
				(s) => s.id !== shiftId,
			),
		},
	}));

	const restore = () => {
		apply(job.shifts);
		if (cached)
			useShiftStore.setState((state) => ({
				cachedShifts: { ...state.cachedShifts, [job.id]: cached },
			}));
	};

	const undo = async () => {
		restore();
		await ShiftApi.setHidden({ shiftId, token, hidden: false });
	};

	try {
		if (!(await ShiftApi.setHidden({ shiftId, token, hidden: true }))) {
			restore();
			return;
		}
	} catch {
		restore();
		return;
	}

	showUndoToast(i18n.t("jobCard.hide.shiftHidden"), undo);
}

export async function hideShifts({
	job,
	shiftIds,
	token,
}: {
	job: JobSearchType;
	shiftIds: string[];
	token: string;
}) {
	const idSet = new Set(shiftIds.filter(Boolean));
	if (idSet.size === 0) return;
	const { jobSearch } = useJobSearchStore.getState();
	const index = jobSearch.findIndex((j) => j.id === job.id);
	const currentJob = index >= 0 ? jobSearch[index]! : job;
	const remaining = currentJob.shifts.filter((s) => !idSet.has(s.id));
	const cached = useShiftStore.getState().cachedShifts[job.id];

	const apply = (shifts: JobSearchType["shifts"]) => {
		if (shifts.length === 0) {
			useJobSearchStore.setState({
				jobSearch: useJobSearchStore
					.getState()
					.jobSearch.filter((j) => j.id !== job.id),
			});
			return;
		}
		restoreJob(currentJob, index);
		useJobSearchStore.setState({
			jobSearch: useJobSearchStore
				.getState()
				.jobSearch.map((j) => (j.id === job.id ? { ...j, shifts } : j)),
		});
	};

	apply(remaining);
	useShiftStore.setState((state) => ({
		cachedShifts: {
			...state.cachedShifts,
			[job.id]: (state.cachedShifts[job.id] ?? []).filter(
				(s) => !s.id || !idSet.has(s.id),
			),
		},
	}));

	const restore = () => {
		apply(currentJob.shifts);
		if (cached)
			useShiftStore.setState((state) => ({
				cachedShifts: { ...state.cachedShifts, [job.id]: cached },
			}));
	};

	const undo = async () => {
		restore();
		await Promise.all(
			[...idSet].map((shiftId) =>
				ShiftApi.setHidden({ shiftId, token, hidden: false }),
			),
		);
	};

	try {
		const results = await Promise.all(
			[...idSet].map((shiftId) =>
				ShiftApi.setHidden({ shiftId, token, hidden: true }),
			),
		);
		if (results.some((ok) => !ok)) {
			restore();
			return;
		}
	} catch {
		restore();
		return;
	}

	showUndoToast(i18n.t("jobCard.hide.shiftHidden"), undo);
}
