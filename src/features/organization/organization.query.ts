import { useQuery } from "@tanstack/react-query";
import { OrganizationUserStatusEnum } from "@/constants/DatabaseEnum";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { useOrganizationStore } from "@/hooks/stores/employer/Organization";
import OrganizationApi from "./organization.api";
import { organizationKeys } from "./organization.keys";

/**
 * Every organization the user owns, has joined, or has an open invitation to.
 * One list, shared by the switcher, the organizations screen, the profile's
 * invitation dot and a member list's "am I the owner".
 */
export function useOrganizations() {
	const { token } = useAuth();
	return useQuery({
		queryKey: organizationKeys.list,
		queryFn: () => OrganizationApi.getList({ token: token! }),
		enabled: !!token,
	});
}

/**
 * How many invitations are waiting on an answer: counted from the list once
 * it has been read, init's number until then — so answering one moves the
 * badge without anything having to subtract by hand.
 */
export function usePendingInvitationCount() {
	const { data } = useOrganizations();
	const hint = useOrganizationStore((state) => state.pendingInvitations);
	return data
		? data.filter((o) => o.status === OrganizationUserStatusEnum.Pending).length
		: hint;
}

/** The members of one organization, joined and invited alike. */
export function useOrganizationMembers(organizationId: string) {
	const { token } = useAuth();
	return useQuery({
		queryKey: organizationKeys.members(organizationId),
		queryFn: () =>
			OrganizationApi.getMembers({ token: token!, organizationId }),
		enabled: !!token && !!organizationId,
	});
}
