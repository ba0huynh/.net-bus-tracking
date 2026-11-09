import { create } from "zustand";
import useAuthStore from "@/features/auth/hooks/auth.store";

/**
 * The seller commitment ("Cam kết của người đăng tin") an employer must accept
 * before posting a job — Bộ Công Thương, Nghị định 248/2026/NĐ-CP.
 *
 * One modal for the whole app (`SellerTermsModal`, mounted once in the root
 * layout), opened from any create path through `ensureSellerTerms()`. Kept
 * outside React so `utils/api` can open it too when the server answers
 * `seller-terms-required`.
 */
type SellerTermsStore = {
	visible: boolean;
	/** Settles the `ensureSellerTerms()` call that opened the modal, if any. */
	resolve: ((accepted: boolean) => void) | null;
	/** Opens the modal; the promise settles when it is accepted or put off. */
	request: () => Promise<boolean>;
	/** Called by the modal: closes it and settles the waiting action. */
	finish: (accepted: boolean) => void;
};

/**
 * Left after a modal that was just closed (a popover menu, a confirm) before
 * this one is shown: on iOS a Modal presented while another is still being
 * dismissed is silently dropped (see AGENTS.md, nested modals).
 */
const OPEN_DELAY_MS = 350;

export const useSellerTermsStore = create<SellerTermsStore>((set, get) => ({
	visible: false,
	resolve: null,
	request: () =>
		new Promise<boolean>((resolve) => {
			// A second request while one is open takes over: the earlier action is
			// put off rather than left waiting for ever.
			get().resolve?.(false);
			set({ resolve });
			setTimeout(() => set({ visible: true }), OPEN_DELAY_MS);
		}),
	finish: (accepted) => {
		const { resolve } = get();
		set({ visible: false, resolve: null });
		resolve?.(accepted);
	},
}));

/**
 * Whether the signed-in user still has to accept the seller commitment.
 * Only an explicit `null` does: a server that predates the field sends nothing
 * (`undefined`), and then nothing is blocked — the server would say so itself
 * with `seller-terms-required`.
 */
export function needsSellerTerms(): boolean {
	const user = useAuthStore.getState().auth?.user;
	return !!user && user.sellerTermsAcceptedAt === null;
}

/**
 * Call before creating a job (form, AI assistant, duplicate). Resolves `true`
 * straight away when nothing is needed, otherwise shows the commitment and
 * resolves `true` once it has been accepted and saved, `false` on "Để sau" —
 * the caller then drops the action.
 */
export function ensureSellerTerms(): Promise<boolean> {
	if (!needsSellerTerms()) return Promise.resolve(true);
	return useSellerTermsStore.getState().request();
}

/** Thrown by a create path when the commitment was put off: nothing is saved. */
export class SellerTermsDeclinedError extends Error {
	constructor() {
		super("seller-terms-declined");
		this.name = "SellerTermsDeclinedError";
	}
}
