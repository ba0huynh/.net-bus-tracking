import { apiRequest, api } from "../client";
import type {
	AuditLog,
	AuditLogParams,
	CreateAlertRequest,
	ExportParams,
	Paged,
	PublicAlertsParams,
	Report,
	ReportKind,
	ReportParams,
	SearchParams,
	ServiceAlert,
	UpdateAlertRequest,
} from "../types";

/** AlertsReporting — service alerts, reports and the audit log. */
export const alertsApi = {
	listPublicAlerts: (params: PublicAlertsParams) =>
		api.get<Paged<ServiceAlert>>("/api/v1/alerts", params),

	// Admin: alerts.manage
	listAlerts: (params: SearchParams) =>
		api.get<Paged<ServiceAlert>>("/api/v1/admin/alerts", params),
	getAlert: (id: number) => api.get<ServiceAlert>(`/api/v1/admin/alerts/${id}`),
	createAlert: (body: CreateAlertRequest) =>
		api.post<ServiceAlert>("/api/v1/admin/alerts", body),
	updateAlert: (id: number, body: UpdateAlertRequest) =>
		api.patch<ServiceAlert>(`/api/v1/admin/alerts/${id}`, body),
	publishAlert: (id: number, idempotencyKey?: string) =>
		api.post<ServiceAlert>(`/api/v1/admin/alerts/${id}/publish`, undefined, {
			idempotencyKey: idempotencyKey ?? true,
		}),
	endAlert: (id: number, reason: string, idempotencyKey?: string) =>
		api.post<ServiceAlert>(
			`/api/v1/admin/alerts/${id}/end`,
			{ reason },
			{ idempotencyKey: idempotencyKey ?? true },
		),

	// Reports: operations.read.all / reporting policy
	getReport: (kind: ReportKind, params: ReportParams) =>
		api.get<Report>(`/api/v1/admin/reports/${kind}`, params),
	/** CSV text with the same filters as the report. */
	exportReport: (params: ExportParams) =>
		apiRequest<string>("/api/v1/admin/reports/export", {
			query: params,
			responseType: "text",
		}),

	// audit.read
	listAuditLogs: (params: AuditLogParams) =>
		api.get<Paged<AuditLog>>("/api/v1/admin/audit-logs", params),
};
