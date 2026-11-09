import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/hooks/auth.context";
import SupportApi, { type SupportTicket } from "./support.api";

/**
 * Cache keys for the user's support tickets. `all` is the prefix of the rest,
 * so invalidating it re-reads the list and whichever ticket is open.
 */
export const supportKeys = {
	all: ["support-tickets"] as const,
	list: ["support-tickets", "list"] as const,
	detail: (id: string) => ["support-tickets", "detail", id] as const,
};

/** The user's tickets, newest first. */
export function useSupportTickets() {
	const { token } = useAuth();
	return useQuery({
		queryKey: supportKeys.list,
		queryFn: () => SupportApi.list(),
		enabled: !!token,
	});
}

/**
 * One ticket; `null` once the server says it is gone or not theirs.
 *
 * Starts from the row in the list when there is one, so a ticket opened from
 * the list shows at once — the list sends whole tickets.
 */
export function useSupportTicket(id: string) {
	const { token } = useAuth();
	const client = useQueryClient();
	return useQuery({
		queryKey: supportKeys.detail(id),
		queryFn: () => SupportApi.get(id),
		enabled: !!token && !!id,
		initialData: () =>
			client
				.getQueryData<SupportTicket[]>(supportKeys.list)
				?.find((ticket) => ticket.id === id),
		// As fresh as the list it came from, not as fresh as "now".
		initialDataUpdatedAt: () =>
			client.getQueryState(supportKeys.list)?.dataUpdatedAt,
		// Asked again on every opening, however fresh the copy in hand: this
		// screen is where the push about a reply lands, and that reply is newer
		// than anything read a moment before it was written.
		refetchOnMount: "always",
	});
}

/**
 * Opens a ticket. A refusal comes back as `ok: false` rather than thrown (see
 * `SupportApi.create`), so the form reads the result either way.
 */
export function useCreateSupportTicket() {
	const client = useQueryClient();
	return useMutation({
		mutationFn: SupportApi.create,
		onSuccess: (result) => {
			if (result.ok) client.invalidateQueries({ queryKey: supportKeys.all });
		},
	});
}

/** Closes a ticket: the user no longer needs help. */
export function useCloseSupportTicket() {
	const client = useQueryClient();
	return useMutation({
		mutationFn: (id: string) => SupportApi.close(id),
		onSuccess: (ticket) => {
			// The answer is the closed ticket, so the screen shows it without
			// asking again; only the list has to be re-read.
			client.setQueryData<SupportTicket | null>(
				supportKeys.detail(ticket.id),
				ticket,
			);
			client.invalidateQueries({ queryKey: supportKeys.list });
		},
	});
}
