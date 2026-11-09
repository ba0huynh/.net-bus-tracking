import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { OrganizationUserStatusEnum } from "@/constants/DatabaseEnum";
import { useAuth } from "@/features/auth/hooks/auth.context";
import OrganizationApi from "@/features/organization/organization.api";
import {
	refreshOrganizations,
	updateOrganizations,
} from "@/features/organization/organization.keys";
import type { OrganizationInvitationType } from "@/features/organization/organization.type";
import {
	organizationInvitationKeys,
	useOrganizationInvitations,
} from "@/features/organization/organization-invitation.query";

/**
 * The invitations screen's state and its answers, for either side of the line.
 *
 * `declined` picks the side: off, the invitations still waiting on an answer;
 * on, the ones already turned down, where the only move left is to change your
 * mind. One hook for both, because the fetch and the accept are the same call —
 * a second copy would drift.
 *
 * The list is read through the query cache rather than derived from the
 * organization store: that store carries what you own and belong to, and an
 * invitation needs who is asking, which it does not have.
 */
export default function useOrganizationInvitationView({
	declined = false,
}: {
	declined?: boolean;
} = {}) {
	const {
		state: { auth },
		token,
	} = useAuth();
	const queryClient = useQueryClient();

	const list = useOrganizationInvitations(declined);
	const [isRefreshing, setIsRefreshing] = useState(false);
	/** The organizations mid-answer, so their row can show a spinner. */
	const [answering, setAnswering] = useState<string[]>([]);

	// Its own flag rather than the query's `isRefetching`: that is also true for
	// the re-read on coming back to the app, which should not pull the spinner
	// down by itself.
	async function refresh() {
		setIsRefreshing(true);
		try {
			await list.refetch();
		} finally {
			setIsRefreshing(false);
		}
	}

	const isAnswering = (organizationId: string) =>
		answering.includes(organizationId);

	/** One answer, holding the row's spinner until the server has it. */
	const sendAnswer = useMutation({
		mutationFn: ({
			send,
		}: {
			organizationId: string;
			send: () => Promise<void>;
		}) => send(),
		onMutate: ({ organizationId }) =>
			setAnswering((prev) => [...prev, organizationId]),
		onSuccess: (_, { organizationId }) => {
			// The row is dropped only on success — an optimistic removal would leave
			// the invitation gone from the screen but still open on the server.
			queryClient.setQueryData<OrganizationInvitationType[]>(
				organizationInvitationKeys.list(declined),
				(rows) => rows?.filter((i) => i.organizationId !== organizationId),
			);
			// Both sides, not only this one: a refusal has just joined the declined
			// list, which may already be cached without it.
			queryClient.invalidateQueries({
				queryKey: organizationInvitationKeys.all,
			});
		},
		onSettled: (_data, _error, { organizationId }) =>
			setAnswering((prev) => prev.filter((id) => id !== organizationId)),
	});

	function answer(organizationId: string, send: () => Promise<void>) {
		if (!token || isAnswering(organizationId)) return;
		sendAnswer.mutate({ organizationId, send });
	}

	/**
	 * Joins the organization, from either list — the server clears an earlier
	 * refusal with it, so changing your mind needs nobody's permission.
	 *
	 * The badge follows: it counts the invitations still pending in the list.
	 */
	const accept = (organizationId: string) =>
		answer(organizationId, async () => {
			if (!auth) return;
			await OrganizationApi.acceptInvite({
				token: auth.session.token,
				organizationId,
				userId: auth.user.id,
			});
			if (!declined) {
				updateOrganizations((list) =>
					list.map((o) =>
						o.id === organizationId &&
						o.status === OrganizationUserStatusEnum.Pending
							? { ...o, status: OrganizationUserStatusEnum.Joined }
							: o,
					),
				);
				return;
			}
			// A declined invitation was never in the list — the list endpoint leaves
			// those out — so there is no row to flip, and the organization would be
			// missing everywhere: read the list again.
			await refreshOrganizations();
		});

	/**
	 * Turns it down. The organization is dropped from the list as well, since
	 * the server stops returning it and the pending badges count from there.
	 */
	const decline = (organizationId: string) =>
		answer(organizationId, async () => {
			await OrganizationApi.declineInvite({ token: token!, organizationId });
			updateOrganizations((list) =>
				list.filter((o) => o.id !== organizationId),
			);
		});

	return {
		isSignedIn: Boolean(token),
		invitations: list.data ?? [],
		isLoading: list.isLoading,
		isRefreshing,
		// Empty and failed look identical otherwise, and "nobody invited you" is
		// the wrong thing to say when the request did not land.
		hasFailed: list.isError,
		refresh,
		reload: () => {
			list.refetch();
		},
		accept,
		decline,
		isAnswering,
	};
}
