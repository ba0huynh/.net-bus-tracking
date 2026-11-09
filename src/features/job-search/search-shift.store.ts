import { create } from "zustand";
import JobApi from "@/features/job/api/job.api";
import { transformedFilter, useJobSearchStore } from "./search-job.store";
import type { JobSearchType } from "./search.type";
import type { ShiftItemData } from "./search-shift.type";

type ShiftStore = {
	// Key: jobId, Value: Array of shift details
	cachedShifts: Record<string, ShiftItemData[]>;
	isLoadingShifts: Record<string, boolean>;
	fetchShiftsForJob: (
		job: JobSearchType,
		location?: { latitude: number; longitude: number; radius: number } | null,
	) => Promise<void>;
	resetCache: () => void;
};

export const useShiftStore = create<ShiftStore>((set, get) => ({
	cachedShifts: {},
	isLoadingShifts: {},

	fetchShiftsForJob: async (job, location) => {
		const currentCache = get().cachedShifts[job.id];
		const isCurrentlyLoading = get().isLoadingShifts[job.id];

		// Stop if already cached or currently in flight
		if (currentCache || isCurrentlyLoading) return;

		// Set loading for this specific job context
		set((state) => ({
			isLoadingShifts: { ...state.isLoadingShifts, [job.id]: true },
		}));

		try {
			// Fetch open shifts of the job within the active filters if set
			const filters = useJobSearchStore.getState().filters;
			const transformed = transformedFilter(filters);
			const data = await JobApi.getShiftsForJobSearch({
				jobId: job.id,
				latitude: location?.latitude ?? filters.location?.latitude,
				longitude: location?.longitude ?? filters.location?.longitude,
				radius: location?.radius ?? filters.location?.radius,
				minimumHourlyPayment: filters.minimumHourlyPayment ?? undefined,
				minimumTotalPayment: filters.minimumTotalPayment ?? undefined,
				schedule: filters.schedule,
				schedules:
					transformed.schedules && transformed.schedules.length > 0
						? JSON.stringify(transformed.schedules)
						: undefined,
			});

			set((state) => ({
				cachedShifts: { ...state.cachedShifts, [job.id]: data },
			}));
		} catch (error) {
			console.error(`Failed to fetch shift details for job ${job.id}:`, error);
		} finally {
			set((state) => ({
				isLoadingShifts: { ...state.isLoadingShifts, [job.id]: false },
			}));
		}
	},

	resetCache: () => set({ cachedShifts: {}, isLoadingShifts: {} }),
}));
