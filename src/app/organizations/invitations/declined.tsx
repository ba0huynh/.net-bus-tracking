import OrganizationInvitationView from "@/views/organization-invitation/organization-invitation-view";

/**
 * The other side of the invitations queue: the ones already turned down.
 *
 * Same view, `declined` on — the list, the card and the accept are identical,
 * and only the refusal is missing because it has already happened.
 */
const DeclinedInvitationPage = () => {
	return <OrganizationInvitationView declined />;
};

export default DeclinedInvitationPage;
