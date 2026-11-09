import { queryClient } from "@/features/query/query-client";
import type OrganizationApi from "./organization.api";

/** One organization the user owns, has joined, or has been invited to. */
export type OrganizationType = Awaited<
	ReturnType<typeof OrganizationApi.getList>
>[number];
/** One member of an organization, joined or still invited. */
export type OrganizationMemberType = Awaited<
	ReturnType<typeof OrganizationApi.getMembers>
>[number];

/**
 * Cache keys for the user's organizations and their members. `all` is the
 * prefix of the rest.
 *
 * Apart from the hooks in `organization.query`, which need the session: init
 * hands over the list it already read, from outside React.
 */
export const organizationKeys = {
	all: ["organizations"] as const,
	list: ["organizations", "list"] as const,
	members: (organizationId: string) =>
		["organizations", "members", organizationId] as const,
};

/**
 * Puts a list already read into the cache — employer init returns the
 * organizations with everything else, so the screens that show them open
 * without asking again.
 */
export function seedOrganizations(organizations: OrganizationType[]) {
	queryClient.setQueryData<OrganizationType[]>(
		organizationKeys.list,
		organizations,
	);
}

/**
 * Changes the list in place, for what a save has just made certain. Does
 * nothing before the list has been read.
 */
export function updateOrganizations(
	update: (organizations: OrganizationType[]) => OrganizationType[],
) {
	queryClient.setQueryData<OrganizationType[]>(organizationKeys.list, (list) =>
		list ? update(list) : list,
	);
}

/** Re-reads the list — for when what changed is not known here. */
export function refreshOrganizations() {
	return queryClient.invalidateQueries({ queryKey: organizationKeys.list });
}

/** The same, for one organization's members. */
export function updateOrganizationMembers(
	organizationId: string,
	update: (members: OrganizationMemberType[]) => OrganizationMemberType[],
) {
	queryClient.setQueryData<OrganizationMemberType[]>(
		organizationKeys.members(organizationId),
		(members) => (members ? update(members) : members),
	);
}
