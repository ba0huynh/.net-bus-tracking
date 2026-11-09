import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Platform } from "react-native";
import { isSameDay } from "@/common/helper/time.helper";
import {
	AutoApplyStatusTypes,
	ShiftUserStatusTypes,
} from "@/common/types/entity.type";
import { useAuth } from "@/features/auth/hooks/auth.context";
import useRefetchOnFocus from "@/features/query/refetch-on-focus.hook";
import { refreshMyShifts } from "@/features/shift-list-worker/my-shifts.keys";
import { useMyShifts } from "@/features/shift-list-worker/my-shifts.query";
import type { ShiftListWorkerItem } from "@/features/shift-list-worker/shift-list-worker.type";

/**
 * The shifts waiting on the worker's yes: approved by the employer and not yet
 * confirmed. It is what the banner counts, so it is what the banner opens.
 */
export const NEEDS_ANSWER_FILTER = "needs-answer";
/** The shifts the worker is working right now. */
export const IN_PROGRESS_FILTER = "in-progress";

export type ShiftFilter =
	| "all"
	| typeof NEEDS_ANSWER_FILTER
	| typeof IN_PROGRESS_FILTER
	| typeof ShiftUserStatusTypes.Pending
	| typeof ShiftUserStatusTypes.Confirmed;

export const VALID_SHIFT_TABS: ShiftFilter[] = [
	"all",
	NEEDS_ANSWER_FILTER,
	IN_PROGRESS_FILTER,
	ShiftUserStatusTypes.Pending,
	ShiftUserStatusTypes.Confirmed,
];

function isValidShiftTab(tab: unknown): tab is ShiftFilter {
	return typeof tab === "string" && VALID_SHIFT_TABS.includes(tab as ShiftFilter);
}

export type FilterChip = {
	value: ShiftFilter;
	title: string;
	count: number;
	/** A dot for the one filter that is waiting on the worker. */
	showBadge?: boolean;
};

/** One calendar day of the list, in start-time order. */
export type ShiftDayGroup = {
	key: string;
	date: Date;
	shifts: ShiftListWorkerItem[];
};

/** One array for "not read yet", so the lists worked out from it stay put. */
const NO_SHIFTS: ShiftListWorkerItem[] = [];

const startOfDay = (date: Date) => {
	const d = new Date(date);
	d.setHours(0, 0, 0, 0);
	return d;
};
const dayKey = (date: Date) => startOfDay(date).toISOString();

/**
 * Waiting on the worker's yes: approved by the employer and not yet confirmed,
 * or signed up by auto-apply and not yet accepted — whatever the employer has
 * decided about it so far.
 */
const needsAnswer = (shift: ShiftListWorkerItem) =>
	shift.status === ShiftUserStatusTypes.Approved ||
	shift.autoApplyStatus === AutoApplyStatusTypes.Pending;

/**
 * Being worked right now: the hours have begun and not ended, the worker holds
 * a place on it, and — on a job that asks for check-in — they have checked in
 * and not yet checked out. Without check-in the hours alone decide.
 */
const isInProgress = (shift: ShiftListWorkerItem, now: number) =>
	shift.status === ShiftUserStatusTypes.Confirmed &&
	now < shift.endTime.getTime() &&
	(shift.startTime.getTime() <= now || !!shift.checkedInAt) &&
	(!shift.requiresCheckIn || (!!shift.checkedInAt && !shift.checkedOutAt));

/**
 * The time, moved on every minute: a shift starts and ends while the tab
 * stays open, and the in-progress filter has to follow without a refresh.
 */
function useNow() {
	const [now, setNow] = useState(() => Date.now());
	useEffect(() => {
		const id = setInterval(() => setNow(Date.now()), 60_000);
		return () => clearInterval(id);
	}, []);
	return now;
}

export default function useMyShiftView() {
	const {
		state: { auth, isLoading: isPendingAuth },
	} = useAuth();
	const { t } = useTranslation();
	const params = useLocalSearchParams<{ tab?: string }>();

	const getInitialTab = (): ShiftFilter => {
		if (Platform.OS === "web" && typeof window !== "undefined") {
			try {
				const searchParams = new URLSearchParams(window.location.search);
				const urlTab = searchParams.get("tab");
				if (isValidShiftTab(urlTab)) return urlTab;
			} catch {
				// Fallback to params
			}
		}
		if (isValidShiftTab(params.tab)) return params.tab;
		return "all";
	};

	const [activeTab, setActiveTabState] = useState<ShiftFilter>(getInitialTab);

	useEffect(() => {
		if (isValidShiftTab(params.tab) && params.tab !== activeTab) {
			setActiveTabState(params.tab);
		}
	}, [params.tab, activeTab]);

	useEffect(() => {
		if (Platform.OS !== "web" || typeof window === "undefined") return;

		const handlePopState = () => {
			try {
				const searchParams = new URLSearchParams(window.location.search);
				const tabParam = searchParams.get("tab");
				if (isValidShiftTab(tabParam)) {
					setActiveTabState(tabParam);
				} else {
					setActiveTabState("all");
				}
			} catch {
				// Ignore
			}
		};

		window.addEventListener("popstate", handlePopState);
		return () => window.removeEventListener("popstate", handlePopState);
	}, []);

	const setActiveTab = useCallback((newTab: ShiftFilter) => {
		setActiveTabState(newTab);
		if (Platform.OS === "web" && typeof window !== "undefined") {
			try {
				const url = new URL(window.location.href);
				url.searchParams.set("tab", newTab);
				window.history.replaceState(null, "", url.toString());
			} catch {
				// Ignore
			}
		}
		try {
			router.setParams({ tab: newTab });
		} catch {
			// router.setParams may be a no-op if route is not mounted yet
		}
	}, []);
	const [showCalendarModal, setShowCalendarModal] = useState(false);
	const [selectedDate, setSelectedDate] = useState<Date | null>(null);
	const [isRefreshing, setIsRefreshing] = useState(false);
	const myShifts = useMyShifts();
	const now = useNow();
	const shifts = myShifts.data ?? NO_SHIFTS;
	const isLoading = (myShifts.isLoading && !!auth) || isPendingAuth;

	const sorted = useMemo(
		() =>
			[...shifts].sort((a, b) => a.startTime.getTime() - b.startTime.getTime()),
		[shifts],
	);

	const filterChips: FilterChip[] = useMemo(() => {
		const count = (status?: string) =>
			status ? sorted.filter((s) => s.status === status).length : sorted.length;
		return [
			{ value: "all", title: t("screens.shiftList.all"), count: count() },
			// Second, not last: it is the only filter waiting on the worker.
			{
				value: NEEDS_ANSWER_FILTER,
				title: t("screens.shiftList.needsAnswer"),
				count: sorted.filter(needsAnswer).length,
			},
			{
				value: IN_PROGRESS_FILTER,
				title: t("screens.shiftList.inProgress"),
				count: sorted.filter((s) => isInProgress(s, now)).length,
			},
			{
				value: ShiftUserStatusTypes.Pending,
				title: t("screens.shiftList.pending"),
				count: count(ShiftUserStatusTypes.Pending),
			},
			{
				value: ShiftUserStatusTypes.Confirmed,
				title: t("screens.shiftList.confirmed"),
				count: count(ShiftUserStatusTypes.Confirmed),
			},
			// No "rejected" filter: a refused or ended shift is an exit now, not
			// a status, and this list only returns shifts the worker is still on.
		];
	}, [sorted, t, now]);

	const showShifts = useMemo(
		() =>
			sorted.filter(
				(shift) =>
					(activeTab === "all" ||
						(activeTab === NEEDS_ANSWER_FILTER
							? needsAnswer(shift)
							: activeTab === IN_PROGRESS_FILTER
								? isInProgress(shift, now)
								: shift.status === activeTab)) &&
					(!selectedDate || isSameDay(shift.startTime, selectedDate)),
			),
		[sorted, activeTab, selectedDate, now],
	);

	/** The list split by the day each shift starts on. */
	const groups: ShiftDayGroup[] = useMemo(() => {
		const byDay = new Map<string, ShiftDayGroup>();
		for (const shift of showShifts) {
			const key = dayKey(shift.startTime);
			const group = byDay.get(key) ?? {
				key,
				date: startOfDay(shift.startTime),
				shifts: [],
			};
			group.shifts.push(shift);
			byDay.set(key, group);
		}
		return [...byDay.values()];
	}, [showShifts]);

	/**
	 * How many shifts wait on the worker's answer, and where to find them.
	 *
	 * The same shifts as the tab it opens, so the two numbers always agree.
	 */
	const needsAction = useMemo(
		() => ({
			count: sorted.filter(needsAnswer).length,
			target: NEEDS_ANSWER_FILTER as ShiftFilter,
		}),
		[sorted],
	);

	const handleDateSelect = (date: Date) => {
		setSelectedDate(date);
		setShowCalendarModal(false);
	};
	const clearDateFilter = () => setSelectedDate(null);

	async function handleRefresh() {
		setIsRefreshing(true);
		try {
			await refreshMyShifts();
		} finally {
			setIsRefreshing(false);
		}
	}

	/**
	 * On every visit, not only the first mount. This is a tab, so it stays
	 * mounted while the worker applies to a shift, confirms one, or has an
	 * employer decide on them elsewhere in the app — a list fetched once would
	 * quietly go out of date. The stored shifts stay on screen while it
	 * re-reads, so a return visit updates in place rather than flashing.
	 */
	useRefetchOnFocus(refreshMyShifts);

	return {
		filterChips,
		showShifts,
		groups,
		needsAction,
		handleRefresh,
		isLoading,
		isRefreshing,
		handleDateSelect,
		clearDateFilter,
		selectedDate,
		setActiveTab,
		showCalendarModal,
		setShowCalendarModal,
		activeTab,
	};
}
