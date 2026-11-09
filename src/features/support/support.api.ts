import API_ROUTES from "@/constants/route";
import api from "@/utils/api";

const URL = API_ROUTES.supportTickets;

export const SUPPORT_CATEGORIES = [
	"account",
	"verification",
	"job",
	"payment",
	"bug",
	"other",
] as const;
export type SupportCategory = (typeof SUPPORT_CATEGORIES)[number];

export type SupportStatus = "open" | "in_progress" | "resolved" | "closed";

/** Server-side limits — the form stops at the same lengths. */
export const SUPPORT_SUBJECT_MAX = 150;
export const SUPPORT_MESSAGE_MAX = 5000;

export type SupportTicket = {
	id: string;
	createdAt: string;
	updatedAt: string;
	category: SupportCategory;
	subject: string;
	message: string;
	status: SupportStatus;
	/** The team's answer; null until someone replies. */
	adminReply: string | null;
	repliedAt: string | null;
	/** The ticket's conversation with the support team; null for older tickets. */
	chatId: string | null;
};

/** Whether the team still owes an answer — and whether the user may close it. */
export const isSupportTicketActive = (status: SupportStatus) =>
	status === "open" || status === "in_progress";

// `requiresAuth` on the two reads: opened cold — a deep link, the push about a
// reply — the screen asks before the stored session is back, and without it
// the request went out signed out and was refused.
async function list() {
	const res = await api.fetch(URL.route, { method: "GET", requiresAuth: true });
	if (!res.ok) throw new Error(`support tickets: HTTP ${res.status}`);
	return (await res.json()) as SupportTicket[];
}

/** Null when the ticket is gone or not this user's — the server answers 404 for both. */
async function get(id: string) {
	const res = await api.fetch(URL.detail(id), {
		method: "GET",
		requiresAuth: true,
	});
	if (res.status === 404) return null;
	if (!res.ok) throw new Error(`support ticket: HTTP ${res.status}`);
	return (await res.json()) as SupportTicket;
}

/**
 * `too-many-tickets` is the daily limit, returned rather than thrown so the
 * form can say so instead of a generic failure.
 *
 * Any other refusal carries the server's own `message` when it sent one — a
 * restricted account, a server fault — so the form shows the actual reason;
 * it is silenced here only because the form prints it, not a toast.
 */
async function create(body: {
	category: SupportCategory;
	subject: string;
	message: string;
	platform?: string;
	appVersion?: string;
}): Promise<
	| { ok: true; ticket: SupportTicket }
	| { ok: false; error: "too-many-tickets" | "failed"; message?: string }
> {
	const res = await api.fetch(URL.route, {
		method: "POST",
		body,
		silentMessage: true,
	});
	if (res.status === 429) return { ok: false, error: "too-many-tickets" };
	if (!res.ok) {
		// Not every refusal is JSON, and not every JSON one has a message.
		const body = (await res.json().catch(() => null)) as {
			message?: unknown;
		} | null;
		const message =
			typeof body?.message === "string" && body.message
				? body.message
				: undefined;
		return { ok: false, error: "failed", message };
	}
	return { ok: true, ticket: (await res.json()) as SupportTicket };
}

async function close(id: string) {
	const res = await api.fetch(URL.close(id), { method: "POST" });
	if (!res.ok) throw new Error(`close support ticket: HTTP ${res.status}`);
	return (await res.json()) as SupportTicket;
}

const SupportApi = { list, get, create, close } as const;
export default SupportApi;
