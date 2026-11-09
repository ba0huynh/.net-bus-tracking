import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/hooks/auth.context";
import OrganizationApi from "./organization.api";

/**
 * Cache keys for the signed-in user's invitations. `all` is the prefix of both
 * sides, so invalidating it re-reads the waiting list and the declined one
 * together — an answer on one side can change the other.
 */
export const organizationInvitationKeys = {
	all: ["organization-invitations"] as const,
	list: (declined: boolean) =>
		["organization-invitations", "list", { declined }] as const,
};

/** One side of the invitations: still waiting, or already turned down. */
export function useOrganizationInvitations(declined: boolean) {
	const { token } = useAuth();
	return useQuery({
		queryKey: organizationInvitationKeys.list(declined),
		queryFn: () => OrganizationApi.getInvitations({ token: token!, declined }),
		enabled: !!token,
	});
}
