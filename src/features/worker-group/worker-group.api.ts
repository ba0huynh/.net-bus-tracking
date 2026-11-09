import * as z from "zod";
import env from "@/../env";
import api from "@/utils/api";

const GROUP_URL = `${env.API_URL}/employer/groups`;

const workerGroupSchema = z.object({
	id: z.string(),
	name: z.string(),
	isAutoVerified: z.boolean(),
	/** Null for a personal group — one kept on the employer's own account. */
	organizationId: z.string().nullish(),
});
const workerGroupUserSchema = z.object({
	id: z.string(),
	name: z.string(),
	image: z.string().nullable(),
	username: z.string(),
});
const workerGroupJobSchema = z.object({
	id: z.string(),
	title: z.string().nullish(),
	description: z.string().nullish(),
});

export type WorkerGroupType = z.infer<typeof workerGroupSchema>;

// Parsed strictly throughout, as the store these reads came from did: a refusal
// answers with a `{ message }` envelope, and that must fail the read rather
// than reach a list as its rows.

/** One organization's groups, or the personal ones when there is none. */
async function getList({
	token,
	organizationId,
}: {
	token: string;
	organizationId: string | null;
}) {
	return z.array(workerGroupSchema).parse(
		await api.fetchJson(GROUP_URL, {
			method: "GET",
			token,
			// Omitted for personal groups: absent means "groups with no
			// organization" to the server, which is exactly the personal list.
			params: organizationId ? { organizationId } : undefined,
		}),
	);
}

/** The workers in one group. */
async function getUsers({
	token,
	groupId,
}: {
	token: string;
	groupId: string;
}) {
	return z.array(workerGroupUserSchema).parse(
		await api.fetchJson(`${GROUP_URL}/${groupId}/users`, {
			method: "GET",
			token,
		}),
	);
}

/** The jobs one group is attached to. */
async function getJobs({ token, groupId }: { token: string; groupId: string }) {
	return z.array(workerGroupJobSchema).parse(
		await api.fetchJson(`${GROUP_URL}/${groupId}/jobs`, {
			method: "GET",
			token,
		}),
	);
}

/** A request the server turned down — its reason is already on screen as a toast. */
function assertOk(res: Response) {
	if (!res.ok) throw new Error(`worker group request refused: ${res.status}`);
}

/** Creates a group and answers with it. Any member of the organization may. */
async function create({
	token,
	name,
	isAutoVerified,
	organizationId,
}: {
	token: string;
	name: string;
	isAutoVerified: boolean;
	/** Null makes a personal group. */
	organizationId: string | null;
}): Promise<WorkerGroupType> {
	const id = z.string().parse(
		await api.fetchJson(GROUP_URL, {
			method: "POST",
			token,
			body: { name, isAutoVerified, organizationId },
		}),
	);
	return { id, name, isAutoVerified, organizationId };
}

async function update({
	token,
	groupId,
	name,
	isAutoVerified,
}: {
	token: string;
	groupId: string;
	name: string;
	isAutoVerified: boolean;
}) {
	assertOk(
		await api.fetch(`${GROUP_URL}/${groupId}`, {
			// PATCH, not PUT: the route is registered as PATCH, and there is no PUT
			// for a group.
			method: "PATCH",
			token,
			body: { name, isAutoVerified },
		}),
	);
}

async function remove({ token, groupId }: { token: string; groupId: string }) {
	assertOk(
		await api.fetch(`${GROUP_URL}/${groupId}`, { method: "DELETE", token }),
	);
}

/** Puts a worker in a group. False when the server refused. */
async function addUser({
	token,
	groupId,
	userId,
}: {
	token: string;
	groupId: string;
	userId: string;
}) {
	const res = await api.fetch(`${GROUP_URL}/${groupId}/users`, {
		method: "POST",
		token,
		body: { userId },
	});
	return res.ok;
}

/** Takes a worker out of a group. False when the server refused. */
async function removeUser({
	token,
	groupId,
	userId,
}: {
	token: string;
	groupId: string;
	userId: string;
}) {
	const res = await api.fetch(`${GROUP_URL}/${groupId}/users/${userId}`, {
		method: "DELETE",
		token,
	});
	return res.ok;
}

const WorkerGroupApi = {
	getList,
	getUsers,
	getJobs,
	create,
	update,
	remove,
	addUser,
	removeUser,
} as const;
export default WorkerGroupApi;
