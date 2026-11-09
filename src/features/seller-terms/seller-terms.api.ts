import env from "@/../env";
import api from "@/utils/api";

/** The one place the endpoint is named, so a change server-side is one line here. */
export const SELLER_TERMS_URL = `${env.API_URL}/users/me/seller-terms`;

/**
 * Records that the signed-in user accepted the seller commitment. Resolves to
 * the time the server stored, or throws when it refused.
 */
async function accept(): Promise<string> {
	const res = await api.fetch(SELLER_TERMS_URL, {
		method: "POST",
		requiresAuth: true,
		// The modal says itself when this fails.
		silentMessage: true,
	});
	if (!res.ok) throw new Error(`seller terms refused: ${res.status}`);
	const json = (await res.json().catch(() => null)) as {
		sellerTermsAcceptedAt?: unknown;
		data?: { sellerTermsAcceptedAt?: unknown };
	} | null;
	const at = json?.sellerTermsAcceptedAt ?? json?.data?.sellerTermsAcceptedAt;
	// A server that answered OK without the time still accepted it.
	return typeof at === "string" ? at : new Date().toISOString();
}

const SellerTermsApi = { accept } as const;
export default SellerTermsApi;
