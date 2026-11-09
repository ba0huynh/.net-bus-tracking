import { parseData } from "@/common/functions/parseData";
import API_ROUTES from "@/constants/route";
import InitSchema from "@/features/init/init.schema";
import api from "@/utils/api";
import type InitApiTypes from "./init.api.type";

const INIT_URL = API_ROUTES.init;
async function worker({ token, ...body }: InitApiTypes["worker"]["payload"]) {
	return parseData(
		InitSchema.init,
		await api.fetchJson(`${INIT_URL.route}`, {
			method: "POST",
			body,
			token,
		}),
	);
}
const InitApi = { worker } as const;
export default InitApi;
