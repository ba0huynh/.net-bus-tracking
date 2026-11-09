import AsyncStorage from "@react-native-async-storage/async-storage";
import dayjs from "dayjs";
import * as z from "zod";
import { create } from "zustand";
import { CategorySchema } from "@/entities/category.entity";
import JobApi from "@/features/job/api/job.api";
import DateServices from "@/services/date.service";
import type { JobSearchType } from "./search.type";
import { useShiftStore } from "./search-shift.store";

type SearchParams = {
	reset?: boolean;
	token?: string | null;
};
export const FilterSchema = z.object({
	schedule: z.boolean(),
	categories: z.array(CategorySchema),
	/**
	 * `.catch(null)`: a cleared payment filter used to be saved as `undefined`,
	 * which JSON drops, so filters already in storage can lack these keys. Read
	 * as "no minimum" rather than failing the whole saved filter.
	 */
	minimumTotalPayment: z.number().nullable().catch(null),
	minimumHourlyPayment: z.number().nullable().catch(null),
	shifts: z.array(
		z.object({
			id: z.string(),
			day: z.string().transform((val) => DateServices.toDate(val)),
			shifts: z.array(
				z.object({
					in: z.string().transform((val) => DateServices.toDate(val)),
					out: z.string().transform((val) => DateServices.toDate(val)),
					id: z.string(),
				}),
			),
		}),
	),
	showAllJobs: z.boolean(),
	/**
	 * Jobs from employers the viewer follows / jobs they are approved onto.
	 *
	 * `.catch` because this same schema parses the filter saved to storage by an
	 * older build, which has neither key. Without it the whole saved filter fails
	 * to parse and every filter the user had set resets on upgrade.
	 */
	followedEmployers: z.boolean().catch(false),
	approved: z.boolean().catch(false),
	/** Free-text search over title and description. */
	q: z.string().catch(""),
	location: z
		.object({ latitude: z.number(), longitude: z.number(), radius: z.number() })
		.nullable(),
});

export type FilterType = z.infer<typeof FilterSchema>;
type JobStore = {
	jobSearch: JobSearchType[];

	filters: FilterType;
	isLoading: boolean;
	isFullyLoaded: boolean;
	search: (params: SearchParams) => Promise<void>;
	onChange: (
		arg0: Partial<
			{
				token: string;
			} & FilterType
		>,
	) => void;
};

export const useJobSearchStore = create<JobStore>((set, get) => ({
	jobSearch: [],
	isLoading: true,
	isFullyLoaded: false,
	filters: {
		categories: [],
		location: null,
		schedule: false,
		shifts: [],
		showAllJobs: false,
		followedEmployers: false,
		approved: false,
		q: "",
		minimumHourlyPayment: null,
		minimumTotalPayment: null,
	},
	search: async ({ reset = false, token }) => {
		if (get().isFullyLoaded && !reset) return;

		set({
			isLoading: true,
			isFullyLoaded: reset ? false : undefined,
		});

		const res = await JobApi.search({
			...transformedFilter(),
			token,
			limits: 8,
			loadedIds: reset ? [] : get().jobSearch.map((i) => i.id),
		});

		set({
			isLoading: false,
			isFullyLoaded:
				res.length < 8 || get().jobSearch.length + res.length > 100
					? true
					: undefined,
			jobSearch: reset ? res : [...get().jobSearch, ...res],
		});
	},
	onChange: (changes) => {
		const { token, ...filters } = {
			...get().filters,
			...changes,
		};

		set({ filters });
		AsyncStorage.setItem("filter", JSON.stringify(filters));

		// 1. Flush the shift cache immediately when filters change
		useShiftStore.getState().resetCache();

		// 2. Fire the global query reset sequence
		useJobSearchStore.getState().search({
			token,
			reset: true,
		});
	},
}));

export const transformedFilter = (search?: FilterType | null) => {
	const filter = search ?? useJobSearchStore.getState().filters;
	const schedules = filter.shifts
		.flatMap((shift) => {
			if (shift.shifts.length === 0) {
				const startTime = dayjs(shift.day).startOf("day");
				return {
					startTime: startTime.toDate(),
					endTime: startTime.add(1, "day").toDate(),
				};
			} else {
				return shift.shifts.map((s) => {
					const startTime = dayjs(shift.day)
						.hour(dayjs(s.in).hour())
						.minute(dayjs(s.in).minute());
					let endTime = dayjs(shift.day)
						.hour(dayjs(s.out).hour())
						.minute(dayjs(s.out).minute());
					while (endTime.valueOf() <= startTime.valueOf()) {
						endTime = endTime.add(1, "day");
					}
					return {
						startTime: startTime.toDate(),
						endTime: endTime.toDate(),
					};
				});
			}
		})
		.sort((a, b) => a.startTime.getTime() - b.startTime.getTime())
		.reduce(
			(merged, current) => {
				if (merged.length === 0) return [current];

				const last = merged[merged.length - 1];

				if (current.startTime.getTime() <= last.endTime.getTime()) {
					last.endTime = new Date(
						Math.max(last.endTime.getTime(), current.endTime.getTime()),
					);
					return merged;
				}

				return [...merged, current];
			},
			[] as { startTime: Date; endTime: Date }[],
		);
	return {
		schedules,
		categories: filter.categories.map((c) => c.id),
		location: filter.location,
		schedule: filter.schedule,
		minimumHourlyPayment: filter.minimumHourlyPayment,
		minimumTotalPayment: filter.minimumTotalPayment,
		showAllJobs: filter.showAllJobs,
		followedEmployers: filter.followedEmployers,
		approved: filter.approved,
		q: filter.q.trim() || null,
	};
};
