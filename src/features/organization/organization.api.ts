import z from "zod";
import { parseData } from "@/common/functions/parseData";
import API_ROUTES from "@/constants/route";
import api from "@/utils/api";
import {
	inviteResultSchema,
	organizationInvitationSchema,
	organizationMemberSchema,
	organizationSchema,
	removeResultSchema,
} from "./organization.type";

const ORG_URL = API_ROUTES.employer.organizations;

/** Everything you own or belong to, invitations included. */
async function getList({ token }: { token: string }) {
	return parseData(
		z.array(organizationSchema),
		await api.fetchJson(ORG_URL.route, { method: "GET", token }),
	);
}

/** The caller becomes the owner. Only the id comes back. */
async function create({ token, name }: { token: string; name: string }) {
	const res = await api.fetchJson<{ id: string }>(ORG_URL.route, {
		method: "POST",
		body: { name },
		token,
	});
	return res.id;
}

/** Owner only — a member gets `403 Not your organization`. */
async function rename({
	token,
	organizationId,
	name,
}: {
	token: string;
	organizationId: string;
	name: string;
}) {
	await api.fetch(ORG_URL.detail(organizationId).route, {
		method: "PATCH",
		body: { name },
		token,
	});
}

/**
 * One path, two meanings: the **owner** deletes the organization for everyone,
 * a **member** only leaves it. Word the confirmation from `isOwner`, not from
 * the endpoint.
 *
 * Deleting does not delete the jobs — they detach and stay with their current
 * owners. Leaving is different: the member's jobs in this organization
 * transfer to the owner, and they lose access to jobs they created.
 */
async function deleteOrLeave({
	token,
	organizationId,
}: {
	token: string;
	organizationId: string;
}) {
	await api.fetch(ORG_URL.detail(organizationId).route, {
		method: "DELETE",
		token,
	});
}

/**
 * The members. **The owner is not among them** — render them separately from
 * `ownerId` or the list looks like it is missing someone.
 *
 * `403` for a pending invitee: they cannot see who else is in.
 */
async function getMembers({
	token,
	organizationId,
}: {
	token: string;
	organizationId: string;
}) {
	return parseData(
		z.array(organizationMemberSchema),
		await api.fetchJson(ORG_URL.detail(organizationId).users, {
			method: "GET",
			token,
		}),
	);
}

/**
 * Invites by user id — there is no invite-by-email or by-username endpoint.
 *
 * Returns who was **actually** invited: someone already invited or joined is
 * skipped rather than erroring or being reset to pending, so local state is
 * reconciled against this, not against the request.
 */
async function invite({
	token,
	organizationId,
	userIds,
}: {
	token: string;
	organizationId: string;
	userIds: string[];
}) {
	const { invited } = parseData(
		inviteResultSchema,
		await api.fetchJson(ORG_URL.detail(organizationId).users, {
			method: "POST",
			body: { userIds },
			token,
		}),
	);
	return invited;
}

/**
 * Owner only. Returns who was removed **and the jobs that changed hands** —
 * show those in the confirmation rather than letting jobs quietly appear in
 * someone else's list.
 */
async function removeMembers({
	token,
	organizationId,
	userIds,
}: {
	token: string;
	organizationId: string;
	userIds: string[];
}) {
	return parseData(
		removeResultSchema,
		await api.fetchJson(ORG_URL.detail(organizationId).users, {
			method: "DELETE",
			body: { userIds },
			token,
		}),
	);
}

/**
 * Accepts your own invitation. `userId` must be the signed-in user — nobody
 * accepts on anyone else's behalf, and the owner cannot force a person in.
 * The body is ignored.
 */
async function acceptInvite({
	token,
	organizationId,
	userId,
}: {
	token: string;
	organizationId: string;
	userId: string;
}) {
	await api.fetch(ORG_URL.detail(organizationId).user(userId), {
		method: "PATCH",
		token,
	});
}

/**
 * The invitations on the signed-in user's side of the decision — always
 * theirs, there is no id to pass.
 *
 * `declined` flips which side: off, the ones still waiting on an answer; on,
 * the ones they turned down and can still change their mind about. The pair
 * covers every invitation exactly once.
 *
 * A narrower list either way than `getList`, which also carries the
 * organizations they own and have already joined.
 */
async function getInvitations({
	token,
	declined = false,
}: {
	token: string;
	declined?: boolean;
}) {
	return parseData(
		z.array(organizationInvitationSchema),
		await api.fetchJson(ORG_URL.invitations, {
			method: "GET",
			token,
			// Only when asking for the other side: the default list is the common
			// call, and it should not carry a query string saying "not the other one".
			params: declined ? { declined: "true" } : undefined,
		}),
	);
}

/**
 * Turns your own invitation down.
 *
 * **Not `deleteOrLeave`.** That endpoint removes a membership and transfers the
 * jobs; this one records the refusal and leaves the row for the owner to see,
 * so they can ask again. `404` when there is no open invitation — including a
 * second tap on one already declined.
 */
async function declineInvite({
	token,
	organizationId,
}: {
	token: string;
	organizationId: string;
}) {
	await api.fetch(ORG_URL.invitation(organizationId), {
		method: "DELETE",
		token,
	});
}

const OrganizationApi = {
	getList,
	getInvitations,
	declineInvite,
	create,
	rename,
	deleteOrLeave,
	getMembers,
	invite,
	removeMembers,
	acceptInvite,
} as const;
export default OrganizationApi;
