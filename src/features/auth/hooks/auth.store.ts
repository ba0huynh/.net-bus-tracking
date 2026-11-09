import { router } from "expo-router";
import { create } from "zustand";
import type { AuthState } from "../auth.type";

type AuthStore = {
	auth: AuthState["auth"];
	/**
	 * True until the saved session has been read back on launch. Mirrored from
	 * AuthProvider so code outside React — utils/api — can tell "nobody is
	 * signed in" from "not known yet".
	 */
	isLoading: boolean;
	handleShowAuthModal: () => void;
	/**
	 * Signs the user out on this device only — the server has already dropped
	 * the session. Set by AuthProvider; utils/api calls it when a request made
	 * with the current token comes back 401.
	 */
	onSessionExpired: (() => void) | null;
	/**
	 * Writes to the session user without a request — the context's `patchUser`.
	 * Set by AuthProvider, for code outside React that learns of a change the
	 * server already made (a top-up arriving over the socket or a push).
	 */
	patchUser:
		| ((patch: Partial<NonNullable<AuthState["auth"]>["user"]>) => void)
		| null;
};

const useAuthStore = create<AuthStore>((set, get) => ({
	auth: null,
	isLoading: true,
	handleShowAuthModal: () => {
		router.push("/signin");
	},
	onSessionExpired: null,
	patchUser: null,
}));
export default useAuthStore;
