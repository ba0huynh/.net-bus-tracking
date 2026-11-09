import {
	type InfiniteData,
	useInfiniteQuery,
	useMutation,
	useQueryClient,
} from "@tanstack/react-query";
import { useMemo, useState } from "react";
import Toast from "react-native-toast-message";
import ShiftHistoryApi from "@/features/shift-history/shift-history.api";
import {
	fetchShiftHistoryPage,
	type ShiftHistoryFilters,
	shiftHistoryKeys,
} from "@/features/shift-history/shift-history.query";
import {
	type HistoryPaymentFilter,
	HistoryPaymentFilters,
	type ShiftHistoryItemType,
} from "@/features/shift-history/shift-history.type";
import { ShiftPaymentStatusTypes } from "@/features/shift-payment/shift-payment.type";
import useTranslate from "@/hooks/translate.hook";

type HistoryPage = Awaited<ReturnType<typeof fetchShiftHistoryPage>>;

/**
 * What the list draws: a heading for each day, then that day's shifts. One
 * flat list rather than nested ones, so it still recycles rows and pages.
 */
export type HistoryRow =
	| { kind: "day"; key: string; date: Date; count: number }
	| { kind: "shift"; key: string; shift: ShiftHistoryItemType };

const startOfDay = (date: Date) => {
	const d = new Date(date);
	d.setHours(0, 0, 0, 0);
	return d;
};
const endOfDay = (date: Date) => {
	const d = new Date(date);
	d.setHours(23, 59, 59, 999);
	return d;
};

/**
 * The worker's finished shifts — by the shift being finished, not by payment —
 * narrowed by a date range and a payment status, a page at a time.
 *
 * Read through the query cache, keyed by the filters: each combination is its
 * own list, so changing a filter and changing it back shows the first list at
 * once and re-reads it behind the scenes. Loading, paging and "a slow answer
 * must not land on newer filters" are the cache's job, not this hook's.
 */
export default function useShiftHistoryView() {
	const { t } = useTranslate("view:shiftHistory.");
	const queryClient = useQueryClient();
	const [from, setFromState] = useState<Date | null>(null);
	const [to, setToState] = useState<Date | null>(null);
	const [paymentFilter, setPaymentFilter] = useState<HistoryPaymentFilter>(
		HistoryPaymentFilters.All,
	);
	const [isRefreshing, setIsRefreshing] = useState(false);
	const [confirming, setConfirming] = useState<ShiftHistoryItemType | null>(
		null,
	);

	// Whole days, so picking the same day for both ends shows that day.
	const setFrom = (date: Date | null) => {
		const next = date ? startOfDay(date) : null;
		setFromState(next);
		if (next && to && next > to) setToState(endOfDay(next));
	};
	const setTo = (date: Date | null) => {
		const next = date ? endOfDay(date) : null;
		setToState(next);
		if (next && from && next < from) setFromState(startOfDay(next));
	};
	const clearDates = () => {
		setFromState(null);
		setToState(null);
	};

	const filters: ShiftHistoryFilters = {
		from,
		to,
		paymentStatus:
			paymentFilter === HistoryPaymentFilters.All ? undefined : paymentFilter,
	};
	const history = useInfiniteQuery({
		queryKey: shiftHistoryKeys.list(filters),
		queryFn: ({ pageParam }) => fetchShiftHistoryPage(filters, pageParam),
		initialPageParam: 1,
		getNextPageParam: (last, pages) =>
			last.hasMore ? pages.length + 1 : undefined,
	});
	const shifts = useMemo(
		() => history.data?.pages.flatMap((page) => page.shifts) ?? [],
		[history.data],
	);

	/**
	 * The shifts under the day each started on, in the order they came — newest
	 * first. A day's count is of what has been loaded: a day split across two
	 * pages counts up when the next page arrives.
	 */
	const rows = useMemo(() => {
		const result: HistoryRow[] = [];
		let heading: Extract<HistoryRow, { kind: "day" }> | null = null;
		for (const shift of shifts) {
			const date = startOfDay(new Date(shift.startTime));
			const key = `day-${date.getTime()}`;
			if (!heading || heading.key !== key) {
				heading = { kind: "day", key, date, count: 0 };
				result.push(heading);
			}
			heading.count += 1;
			result.push({ kind: "shift", key: shift.shiftId, shift });
		}
		return result;
	}, [shifts]);

	// Its own flag rather than the query's `isRefetching`: that is also true for
	// the re-read on coming back to the app, which should not pull the spinner
	// down by itself.
	async function refresh() {
		setIsRefreshing(true);
		try {
			await history.refetch();
		} finally {
			setIsRefreshing(false);
		}
	}

	function loadMore() {
		// A failed page leaves the end of the list where it is; scrolling again retries.
		if (!history.hasNextPage || history.isFetchingNextPage || history.isPending)
			return;
		history.fetchNextPage();
	}

	/** "I have been paid" — after the worker says yes in the dialog. */
	const confirm = useMutation({
		mutationFn: async (shift: ShiftHistoryItemType) => {
			// False is a refusal the server already explained in a toast.
			if (!(await ShiftHistoryApi.confirmPaymentReceived(shift.shiftId)))
				throw new Error("payment-not-confirmed");
			return shift;
		},
		onSuccess: (shift) => {
			// Every cached list, not only the one on screen: marked paid in each…
			queryClient.setQueriesData<InfiniteData<HistoryPage>>(
				{ queryKey: shiftHistoryKeys.all },
				(data) =>
					data && {
						...data,
						pages: data.pages.map((page) => ({
							...page,
							shifts: page.shifts.map((item) =>
								item.shiftId === shift.shiftId
									? { ...item, paymentStatus: ShiftPaymentStatusTypes.Paid }
									: item,
							),
						})),
					},
			);
			// …and gone from the ones filtered to "unpaid", where it no longer belongs.
			queryClient.setQueriesData<InfiniteData<HistoryPage>>(
				{
					queryKey: shiftHistoryKeys.all,
					predicate: (query) =>
						(query.queryKey[2] as { paymentStatus?: string | null } | undefined)
							?.paymentStatus === HistoryPaymentFilters.Unpaid,
				},
				(data) =>
					data && {
						...data,
						pages: data.pages.map((page) => ({
							...page,
							shifts: page.shifts.filter(
								(item) => item.shiftId !== shift.shiftId,
							),
						})),
					},
			);
			Toast.show({ type: "success", text1: t("confirmedToast") });
			setConfirming(null);
		},
	});

	function confirmPaid() {
		if (confirming) confirm.mutate(confirming);
	}

	return {
		rows,
		from,
		to,
		setFrom,
		setTo,
		clearDates,
		paymentFilter,
		setPaymentFilter,
		isLoading: history.isPending,
		isRefreshing,
		isLoadingMore: history.isFetchingNextPage,
		hasFailed: history.isError,
		refresh,
		loadMore,
		confirming,
		setConfirming,
		isConfirming: confirm.isPending,
		confirmPaid,
	};
}
