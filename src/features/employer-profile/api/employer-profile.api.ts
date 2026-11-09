import { parseData } from "@/common/functions/parseData";
import API_ROUTES from "@/constants/route";
import api from "@/utils/api";
import {
	EmployerHistoryPageSchema,
	EmployerProfileSchema,
} from "../employer-profile.type";
import type EmployerProfileApiTypes from "./employer-profile.api.type";

/**
 * Works signed out, but `relationship` and `myHistory` are null without a
 * token — send one whenever there is a session, or the screen cannot tell
 * "not following" from "not signed in".
 */
async function get({
	userId,
	token,
}: EmployerProfileApiTypes["get"]["payload"]) {
	return parseData(
		EmployerProfileSchema,
		await api.fetchJson(API_ROUTES.users.detail(userId).employer, {
			method: "GET",
			token,
		}),
	);
}

async function getHistory({
	userId,
	token,
	page,
}: EmployerProfileApiTypes["getHistory"]["payload"]) {
	return parseData(
		EmployerHistoryPageSchema,
		await api.fetchJson(
			`${API_ROUTES.users.detail(userId).employerHistory}?page=${page}`,
			{ method: "GET", token },
		),
	);
}

/**
 * Writes the same flags the profile returns, so a follow can be applied
 * locally instead of refetching. `isBlockedBy` is the employer's to set, not
 * the viewer's.
 */
async function setRelationship({
	userId,
	token,
	...body
}: EmployerProfileApiTypes["setRelationship"]["payload"]) {
	const res = await api.fetch(API_ROUTES.users.detail(userId).relationship, {
		method: "PUT",
		token,
		body,
	});
	// A refusal has to reach the caller, which puts the flag back; its reason
	// is already on screen as a toast.
	if (!res.ok) throw new Error(`relationship refused: ${res.status}`);
}

const EmployerProfileApi = {
	get,
	getHistory,
	setRelationship,
} as const;
export default EmployerProfileApi;
