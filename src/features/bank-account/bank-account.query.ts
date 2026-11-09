import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/hooks/auth.context";
import BankAccountApi from "./bank-account.api";
import { bankAccountKeys } from "./bank-account.keys";

/** The signed-in user's bank accounts. */
export function useBankAccounts() {
	const { token } = useAuth();
	return useQuery({
		queryKey: bankAccountKeys.list,
		queryFn: () => BankAccountApi.getList({ token: token! }),
		enabled: !!token,
	});
}

/**
 * The bank directory, for the picker. Read once and kept: it is the same for
 * everyone and does not change while the app is open. `enabled` is the
 * caller's — the picker only needs it once it is shown.
 */
export function useBanks(enabled = true) {
	return useQuery({
		queryKey: bankAccountKeys.banks,
		queryFn: () => BankAccountApi.getBanks(),
		enabled,
		staleTime: Infinity,
		gcTime: Infinity,
	});
}
