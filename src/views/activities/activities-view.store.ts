import { create } from "zustand";

type ActivitiesViewStoreType = {
	/**
	 * From init, so the tab can show a dot before any queue is read. Once a
	 * queue is read it speaks for itself and its flag stops mattering — the
	 * queues themselves live in the query cache.
	 */
	hasPendingWorkersAlert: boolean;
	hasDueShiftsAlert: boolean;
	hasPendingPaymentAlert: boolean;
};

const useActivitiesViewStore = create<ActivitiesViewStoreType>(() => ({
	hasPendingWorkersAlert: false,
	hasDueShiftsAlert: false,
	hasPendingPaymentAlert: false,
}));

export default useActivitiesViewStore;
