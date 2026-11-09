import * as z from "zod";
import { parseData } from "@/common/functions/parseData";
import API_ROUTES from "@/constants/route";
import { SlotSchema } from "@/entities/slot.entity";
import api from "@/utils/api";
import type SlotApiTypes from "./slot.api.type";

const SLOT_URL = API_ROUTES.slots;

async function deleteSlot({
	token,
	...body
}: SlotApiTypes["delete"]["payload"]) {
	await api.fetch(SLOT_URL, { method: "DELETE", body, token });
}

async function post({ token, ...body }: SlotApiTypes["post"]["payload"]) {
	return parseData(
		z.array(SlotSchema),
		await api.fetchJson(SLOT_URL, { method: "POST", body, token }),
	);
}

async function patch({ token, ...body }: SlotApiTypes["patch"]["payload"]) {
	await api.fetch(SLOT_URL, { method: "PATCH", body, token });
}
const SlotApi = { patch, post, delete: deleteSlot } as const;
export default SlotApi;
