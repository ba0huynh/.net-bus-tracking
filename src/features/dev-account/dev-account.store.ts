import * as z from "zod";
import { create } from "zustand";
import storageHelper from "@/helpers/storage.helper";
import type { Auth } from "../auth/auth.type";

/**
 * Development-only: the pool of session tokens the account switcher can jump
 * between. Never populated in a production build — nothing outside
 * `src/views/dev-account` reads it.
 */
const STORAGE_KEY = "dev_accounts";

const DevAccountSchema = z.object({
	token: z.string(),
	/** Whatever the session reported the last time the token was resolved. */
	name: z.string().nullish(),
	username: z.string().nullish(),
	/** Free-text note, so two accounts of the same person stay apart. */
	note: z.string().nullish(),
	savedAt: z.string(),
});

export type DevAccount = z.infer<typeof DevAccountSchema>;

/** The stored session turned into a row — one place decides what is kept. */
export const devAccountFromAuth = (
	auth: Auth,
	note?: string | null,
): DevAccount => ({
	token: auth.session.token,
	name: auth.user.name,
	username: auth.user.username,
	note,
	savedAt: new Date().toISOString(),
});

type DevAccountStore = {
	accounts: DevAccount[];
	wasLoaded: boolean;
	load: () => Promise<void>;
	/** Upsert by token: re-adding a saved token refreshes its name instead. */
	save: (account: DevAccount) => Promise<void>;
	remove: (token: string) => Promise<void>;
};

const persist = async (accounts: DevAccount[]) => {
	await storageHelper.set(STORAGE_KEY, accounts);
};

export const useDevAccountStore = create<DevAccountStore>((set, get) => ({
	accounts: [],
	wasLoaded: false,
	load: async () => {
		if (get().wasLoaded) return;
		// Anything unreadable is dropped rather than thrown: the shape of this
		// list is only ever changed by a developer editing this file, and losing
		// a scratch list is cheaper than a screen that cannot open.
		const parsed = DevAccountSchema.array().safeParse(
			await storageHelper.getParse(STORAGE_KEY).catch(() => null),
		);
		set({ accounts: parsed.success ? parsed.data : [], wasLoaded: true });
	},
	save: async (account) => {
		const accounts = [
			account,
			...get().accounts.filter((a) => a.token !== account.token),
		];
		set({ accounts });
		await persist(accounts);
	},
	remove: async (token) => {
		const accounts = get().accounts.filter((a) => a.token !== token);
		set({ accounts });
		await persist(accounts);
	},
}));

export default useDevAccountStore;
