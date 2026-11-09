import { create } from "zustand";

type NeedConfigureHintStore = {
	/**
	 * The server's word on whether the job alert still needs setting up: from
	 * init, so the badge can show before the alert and the schedules are read,
	 * and again after each save. Once they are read they answer for themselves
	 * — see `useJobAlertNeedConfigure`.
	 */
	needConfigure: boolean;
};

export const useNeedConfigureHintStore = create<NeedConfigureHintStore>(() => ({
	needConfigure: false,
}));
