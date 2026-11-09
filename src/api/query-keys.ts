import type {
	AdminTripsParams,
	AuditLogParams,
	DateRangeParams,
	IsoDate,
	PageParams,
	PublicAlertsParams,
	ReportKind,
	ReportParams,
	SearchParams,
	SnapshotParams,
	StopSearchParams,
} from "./types";

/**
 * Every query key in one place, as factories, so invalidation can target a
 * whole branch (`qk.routes.all`) or one entry (`qk.routes.detail(1)`).
 *
 * Keys under `qk.me`, `qk.driver` and `qk.admin` belong to the signed-in
 * user and are dropped on sign-out; the public ones are kept.
 */
export const qk = {
	me: ["me"] as const,

	routes: {
		all: ["routes"] as const,
		list: (p: PageParams & { q?: string }) => ["routes", "list", p] as const,
		detail: (id: number) => ["routes", "detail", id] as const,
		timetable: (id: number, date: IsoDate) =>
			["routes", "timetable", id, date] as const,
		vehicles: (id: number) => ["routes", "vehicles", id] as const,
	},

	stops: {
		all: ["stops"] as const,
		list: (p: StopSearchParams) => ["stops", "list", p] as const,
		detail: (id: number) => ["stops", "detail", id] as const,
		arrivals: (id: number) => ["stops", "arrivals", id] as const,
	},

	trips: {
		public: (id: number) => ["trips", "public", id] as const,
	},

	alerts: {
		all: ["alerts"] as const,
		public: (p: PublicAlertsParams) => ["alerts", "public", p] as const,
	},

	passenger: {
		favorites: ["me", "favorites"] as const,
		subscriptions: ["me", "subscriptions"] as const,
	},

	driver: {
		all: ["driver"] as const,
		assignments: (p: PageParams) => ["driver", "assignments", p] as const,
		current: ["driver", "current"] as const,
		incidents: (p: PageParams) => ["driver", "incidents", p] as const,
		history: (p: PageParams & DateRangeParams) =>
			["driver", "history", p] as const,
	},

	admin: {
		all: ["admin"] as const,
		/** One branch per admin resource: users, routes, stops, vehicles… */
		resource: (name: string) => ["admin", name] as const,
		list: (name: string, p: SearchParams | AuditLogParams) =>
			["admin", name, "list", p] as const,
		item: (name: string, id: number | string) =>
			["admin", name, "item", id] as const,
		trips: (p: AdminTripsParams) => ["admin", "trips", "list", p] as const,
		trip: (id: number) => ["admin", "trips", "item", id] as const,
		snapshot: (p: SnapshotParams) => ["admin", "snapshot", p] as const,
		report: (kind: ReportKind, p: ReportParams) =>
			["admin", "reports", kind, p] as const,
	},
};

/** Branches that hold the signed-in user's own data. */
export const PRIVATE_KEYS = [qk.me, qk.driver.all, qk.admin.all] as const;
