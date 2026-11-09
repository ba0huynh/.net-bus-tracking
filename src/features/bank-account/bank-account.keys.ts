import type { BankAccount } from "@/common/interfaces/Bank";
import useAuthStore from "@/features/auth/hooks/auth.store";
import { queryClient } from "@/features/query/query-client";
import BankAccountApi from "./bank-account.api";

/**
 * Cache keys for bank accounts. `all` is the prefix of the user's own data —
 * the bank directory is public and sits apart.
 */
export const bankAccountKeys = {
	all: ["bank-accounts"] as const,
	list: ["bank-accounts", "list"] as const,
	default: ["bank-accounts", "default"] as const,
	/** VietQR's list of banks: the same for everyone, and it does not change. */
	banks: ["banks"] as const,
};

/**
 * The account payouts go to, from the cache when it was read recently and
 * from the server otherwise — for callers outside React, like a button that
 * opens the employer's banking app.
 */
export function fetchDefaultBankAccount(token: string) {
	return queryClient.fetchQuery({
		queryKey: bankAccountKeys.default,
		queryFn: () => BankAccountApi.getDefault({ token }),
	});
}

/**
 * Reads back which account is the default after one is added or removed.
 *
 * The server decides — a first account becomes the default, and removing the
 * default hands it to another — so the app asks rather than guessing, then
 * writes it into the session user so the list's star and badge follow.
 */
async function syncDefault(token: string) {
	await queryClient.invalidateQueries({ queryKey: bankAccountKeys.default });
	const account = await fetchDefaultBankAccount(token);
	useAuthStore
		.getState()
		.patchUser?.({ defaultBankAccountId: account?.id ?? null });
}

/** Adds an account; the list is read again, since only the id comes back. */
export async function addBankAccount(
	token: string,
	body: { number: string; bankBin: string },
) {
	await BankAccountApi.create({ token, ...body });
	await queryClient.invalidateQueries({ queryKey: bankAccountKeys.list });
	// A first account becomes the default server-side, so the star and the
	// "Mặc định" badge follow without the worker having to set it.
	await syncDefault(token);
}

/** Changes an account's number or bank, then reads the list again. */
export async function updateBankAccount(
	token: string,
	body: {
		bankAccountId: string;
		data: Partial<{ number: string; bankBin: string }>;
	},
) {
	await BankAccountApi.update({ token, ...body });
	await queryClient.invalidateQueries({ queryKey: bankAccountKeys.all });
}

export async function deleteBankAccount(token: string, bankAccountId: string) {
	await BankAccountApi.remove({ token, bankAccountId });
	queryClient.setQueryData<BankAccount[]>(bankAccountKeys.list, (accounts) =>
		accounts?.filter((account) => account.id !== bankAccountId),
	);
	// Deleting the default hands it to another account server-side (or clears
	// it when none are left), so the app reads back which one it is.
	await syncDefault(token);
}
