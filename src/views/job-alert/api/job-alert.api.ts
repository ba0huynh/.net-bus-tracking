import z from "zod";
import { parseData } from "@/common/functions/parseData";
import API_ROUTES from "@/constants/route";
import { CategorySchema } from "@/entities/category.entity";
import { JobAlertSchema as JobAlertSchemaEntity } from "@/entities/job_alert.entity";
import api from "@/utils/api";
import { JobAlertSchema } from "../job-alert.type";
import type JobAlertApiTypes from "./job-alert.api.type";

const JobAlert_URL = API_ROUTES.jobAlert;
async function upsert({
	token,
	...body
}: JobAlertApiTypes["upsert"]["payload"]) {
	return parseData(
		JobAlertSchemaEntity,
		await api.fetchJson(`${JobAlert_URL.route}`, {
			method: "PUT",
			token,
			body,
		}),
	);
}
async function deleteJobAlert({
	token,
}: JobAlertApiTypes["delete"]["payload"]) {
	return await api.fetch(`${JobAlert_URL.route}`, { method: "DELETE", token });
}
async function upsertCategory({
	token,
	ids,
}: JobAlertApiTypes["upsertCategory"]["payload"]) {
	return parseData(
		CategorySchema.array(),
		await api.fetchJson(`${JobAlert_URL.categories}`, {
			method: "PUT",
			token,
			body: ids,
		}),
	);
}
async function get({ token }: JobAlertApiTypes["get"]["payload"]) {
	return parseData(
		JobAlertSchema.nullable(),
		await api.fetchJson(`${JobAlert_URL.route}`, { method: "GET", token }),
	);
}
async function getNeedConfigureCheck({
	token,
}: JobAlertApiTypes["getNeedConfigureCheck"]["payload"]) {
	return parseData(
		z.boolean(),
		await api.fetchJson(`${JobAlert_URL.needConfigure}`, {
			method: "GET",
			token,
		}),
	);
}
const JobAlertApi = {
	upsert,
	getNeedConfigureCheck,
	get,
	delete: deleteJobAlert,
	upsertCategory,
} as const;
export default JobAlertApi;
