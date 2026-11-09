import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

/** The three sides of the one app. */
export const AccountModes = {
	Passenger: "passenger",
	Driver: "driver",
	Admin: "admin",
} as const;

export type AccountMode = (typeof AccountModes)[keyof typeof AccountModes];

export const ACCOUNT_MODES: AccountMode[] = [
	AccountModes.Passenger,
	AccountModes.Driver,
	AccountModes.Admin,
];

/** Where each side starts. */
export const MODE_HOME = {
	passenger: "/",
	driver: "/driver",
	admin: "/admin",
} as const satisfies Record<AccountMode, string>;

type AccountModeStore = {
	/** The side the user last picked. Saved on the device. */
	mode: AccountMode;
	setMode: (mode: AccountMode) => void;
};

export const useAccountModeStore = create<AccountModeStore>()(
	persist(
		(set) => ({
			mode: AccountModes.Passenger,
			setMode: (mode) => set({ mode }),
		}),
		{
			name: "account-mode",
			storage: createJSONStorage(() => AsyncStorage),
		},
	),
);
