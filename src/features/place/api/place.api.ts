import { parseData } from "@/common/functions/parseData";
import API_ROUTES from "@/constants/route";
import { PlaceSchema } from "@/entities/place.entity";
import api from "@/utils/api";
import { PlaceDetailSchema, PlaceItemSchema } from "../place.type";
import type PlaceApiTypes from "./place.api.type";

const Place_URL = API_ROUTES.places;
/**
 * The body of an answer the server agreed to. A refusal throws instead — its
 * reason is already on screen as a toast. Without this a refusal's own JSON
 * body read as a success: a release build, where `parseData` falls back to the
 * raw data, would cache `{ message }` as a place.
 */
async function okJson(res: Response) {
	if (!res.ok) throw new Error(`place request refused: ${res.status}`);
	return await res.json();
}
async function getList({ token }: PlaceApiTypes["getList"]["payload"]) {
	return parseData(
		PlaceItemSchema.array(),
		await okJson(
			await api.fetch(`${Place_URL.route}`, { method: "GET", token }),
		),
	);
}
async function getDetail({ id, token }: PlaceApiTypes["getDetail"]["payload"]) {
	return parseData(
		PlaceDetailSchema,
		await okJson(
			await api.fetch(`${Place_URL.detail(id).route}`, {
				method: "GET",
				token,
			}),
		),
	);
}
async function deletePlace({ id, token }: PlaceApiTypes["delete"]["payload"]) {
	return await okJson(
		await api.fetch(`${Place_URL.detail(id).route}`, {
			method: "DELETE",
			token,
		}),
	);
}
async function upsert({ token, ...body }: PlaceApiTypes["upsert"]["payload"]) {
	return parseData(
		PlaceSchema,
		await okJson(
			await api.fetch(`${Place_URL.route}`, { method: "PUT", token, body }),
		),
	);
}
const PlaceApi = {
	getList,
	getDetail,
	upsert,
	delete: deletePlace,
} as const;
export default PlaceApi;
