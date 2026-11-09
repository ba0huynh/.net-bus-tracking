import { type Href, router } from "expo-router";
import { useMemo } from "react";
import type { User } from "@/api/types";
import { canAdminister, canDrive } from "@/features/auth/permissions";
import { useSession } from "@/features/auth/session";
import {
	type AccountMode,
	AccountModes,
	MODE_HOME,
	useAccountModeStore,
} from "./account-mode.store";

/** The sides this user may open. Passenger is always there, even for guests. */
export function availableModes(user: User | null): AccountMode[] {
	const modes: AccountMode[] = [AccountModes.Passenger];
	if (canDrive(user)) modes.push(AccountModes.Driver);
	if (canAdminister(user)) modes.push(AccountModes.Admin);
	return modes;
}

/**
 * The account-type toggle. The picked mode is remembered, but only counts
 * while the signed-in user still has the role for it: after sign-out, or a
 * role being taken away, the app falls back to the passenger side.
 */
export default function useAccountMode() {
	const { user } = useSession();
	const stored = useAccountModeStore((s) => s.mode);
	const available = useMemo(() => availableModes(user), [user]);
	const mode = available.includes(stored) ? stored : AccountModes.Passenger;

	function switchTo(next: AccountMode) {
		if (!available.includes(next)) return;
		useAccountModeStore.getState().setMode(next);
		if (router.canDismiss()) router.dismissAll();
		router.replace(MODE_HOME[next] as Href);
	}

	return { mode, available, switchTo, home: MODE_HOME[mode] as Href };
}
