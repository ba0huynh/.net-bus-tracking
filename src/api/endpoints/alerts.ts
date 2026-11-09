import { api } from "../client";
import type { Paged, PublicAlertsParams, ServiceAlert } from "../types";

/** AlertsReporting — published service alerts (public). */
export const alertsApi = {
	listPublicAlerts: (params: PublicAlertsParams) =>
		api.get<Paged<ServiceAlert>>("/api/v1/alerts", params),
};
