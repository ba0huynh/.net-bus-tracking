import { useQueryClient } from "@tanstack/react-query";
import { useLocalSearchParams } from "expo-router";
import { useCallback, useState } from "react";
import { Decisions } from "@/common/types/action.type";
import {
	JobUserStatusTypes,
	type ShiftUserExitType,
	ShiftUserExitTypes,
} from "@/common/types/entity.type";
import { useAuth } from "@/features/auth/hooks/auth.context";
import {
	hiddenWorkerKeys,
	useHiddenWorkers,
} from "@/features/hidden-worker/hidden-worker.query";
import { setJobWorkerStatus } from "@/features/job-worker-list/job-workers.actions";
import useRefetchOnFocus from "@/features/query/refetch-on-focus.hook";
import ShiftApi from "@/features/shift/api/shift.api";
import type {
	PendingShiftType,
	PendingWorkerJobType,
} from "@/features/shift/types/pending-worker.type";

/**
 * The two sides of the queue, matching the pending screen's tabs: workers who
 * left a **shift**, and applicants who left the **job** before reaching one.
 * They are different endpoints with different response shapes.
 */
export const HiddenTabs = { Shift: "shift", Job: "job" } as const;
export type HiddenTab = (typeof HiddenTabs)[keyof typeof HiddenTabs];

/** The chip row: everyone, or one kind of departure. */
export const ExitFilters = { All: "all", ...ShiftUserExitTypes } as const;
export type ExitFilter = (typeof ExitFilters)[keyof typeof ExitFilters];

/** One shift with the hidden workers that belong to it. */
export type HiddenShiftRow = PendingShiftType & {
	jobStatus: PendingWorkerJobType["jobStatus"];
	/** `${jobStatus}:${shiftId}` — one shift can appear under two job statuses. */
	key: string;
};

export default function useHiddenWorkerView() {
	// Both optional: absent on the employer's overview, and the endpoints serve
	// every scope with the same response shape.
	const { jobId, shiftId } = useLocalSearchParams<{
		jobId?: string;
		shiftId?: string;
	}>();
	const {
		state: { auth },
		token,
	} = useAuth();
	const queryClient = useQueryClient();

	const [activeTab, setActiveTab] = useState<HiddenTab>(HiddenTabs.Shift);
	const [exitFilter, setExitFilter] = useState<ExitFilter>(ExitFilters.All);

	const [isRefreshing, setIsRefreshing] = useState(false);
	/** `${scopeId}:${workerId}` for every approval still in flight. */
	const [approvingKeys, setApprovingKeys] = useState<string[]>([]);

	// One cache entry per filter, so a chip that was looked at before shows what
	// it last held while it is read again.
	const hidden = useHiddenWorkers({
		jobId,
		shiftId,
		exit:
			exitFilter === ExitFilters.All
				? undefined
				: (exitFilter as ShiftUserExitType),
	});
	const { data, refetch } = hidden;

	// `refetch` asks even while the query is still waiting for the session, so
	// the wait is repeated here.
	const load = useCallback(
		async (options?: { cancelRefetch?: boolean }) => {
			if (!token) return;
			await refetch(options);
		},
		[token, refetch],
	);

	// On every visit: a worker restored elsewhere — re-applying, or being
	// accepted back — leaves this list silently, with no push to say so.
	useRefetchOnFocus(load);

	async function handleRefresh() {
		if (isRefreshing) return;
		setIsRefreshing(true);
		try {
			await load();
		} finally {
			setIsRefreshing(false);
		}
	}

	const approvalKey = (scopeId: string, workerId: string) =>
		`${scopeId}:${workerId}`;

	const isApproving = (scopeId: string, workerId: string) =>
		approvingKeys.includes(approvalKey(scopeId, workerId));

	/**
	 * Puts someone back on, whichever way they went. Approval is the only
	 * decision offered here: everyone on this list is already off, so there is
	 * nothing a second refusal would change.
	 *
	 * The row leaves the list on success — coming back clears the exit — and
	 * that is what the reload reflects, so nothing is patched client-side.
	 */
	async function approve(
		scope: { shiftId: string } | { jobId: string },
		workerId: string,
	) {
		const scopeId = "shiftId" in scope ? scope.shiftId : scope.jobId;
		if (!token || isApproving(scopeId, workerId)) return;
		setApprovingKeys((prev) => [...prev, approvalKey(scopeId, workerId)]);
		try {
			if ("shiftId" in scope) {
				await ShiftApi.handleWorker({
					type: "status",
					action: Decisions.Accept,
					shiftId: scope.shiftId,
					workerIds: [workerId],
					token,
				});
			} else {
				await setJobWorkerStatus(token, {
					jobId: scope.jobId,
					workerId,
					status: JobUserStatusTypes.Joined,
				});
			}
			// The other filters' lists, as last read, still hold this row. Dropped,
			// so a chip chosen next loads rather than offering them again.
			queryClient.removeQueries({
				queryKey: hiddenWorkerKeys.all,
				type: "inactive",
			});
			await load();
		} finally {
			setApprovingKeys((prev) =>
				prev.filter((key) => key !== approvalKey(scopeId, workerId)),
			);
		}
	}

	function selectExit(exit: ExitFilter) {
		if (exit === exitFilter) return;
		// The filter is part of the query's key, so choosing one is the request.
		setExitFilter(exit);
	}

	/**
	 * Flattened to one row per shift, keeping the job status each came under.
	 *
	 * The response nests job status → shifts → workers even when a single shift
	 * was asked for, so the same rendering serves every scope.
	 */
	const shiftRows: HiddenShiftRow[] = (data?.shifts ?? []).flatMap((job) =>
		job.shifts.map((shift) => ({
			...shift,
			jobStatus: job.jobStatus,
			key: `${job.jobStatus}:${shift.shiftId}`,
		})),
	);

	// No count endpoint on the shift side — the badge is what this response holds.
	const shiftTotal = shiftRows.reduce(
		(sum, row) => sum + row.workers.length,
		0,
	);

	return {
		isSignedIn: !!auth,
		/** Scoped to one shift, so there is no job-level list to show. */
		hasJobTab: !shiftId,
		activeTab,
		setActiveTab,

		shiftRows,
		shiftTotal,
		jobRows: data?.jobs?.jobs ?? [],
		/** From the job endpoint, and it respects the flag — so it is a real count. */
		jobTotal: data?.jobs?.total ?? 0,

		exitFilter,
		selectExit,
		approve,
		isApproving,
		// Loading until there is an answer for this filter, which also covers the
		// wait for the session: opened cold, an empty list would otherwise show
		// first.
		isLoading: data === undefined && !hidden.isError,
		isRefreshing,
		hasFailed: hidden.isError,
		handleRefresh,
		// Wrapped so a button's press event is not handed on as fetch options.
		reload: () => load(),
	};
}
