import type {
	DateRangeParams,
	IsoDate,
	JourneySearchParams,
	PageParams,
	PublicAlertsParams,
	StopSearchParams,
	UpcomingTripsParams,
} from "./types";

/**
 * Every query key in one place, as factories, so invalidation can target a
 * whole branch (`qk.routes.all`) or one entry (`qk.routes.detail(1)`).
 *
 * Keys under `qk.me`, and `qk.driver` belong to the signed-in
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
		upcoming: (p: UpcomingTripsParams) => ["trips", "upcoming", p] as const,
	},

	alerts: {
		all: ["alerts"] as const,
		public: (p: PublicAlertsParams) => ["alerts", "public", p] as const,
	},

	/** Public journey search; `departIn` is minutes from the time of the fetch. */
	journeys: (
		p: Omit<JourneySearchParams, "departAtUtc"> & { departIn: number },
	) => ["journeys", p] as const,

	/** Street walking path between two points (Geoapify, not our API). */
	walkPath: (fromLat: number, fromLon: number, toLat: number, toLon: number) =>
		["walk-path", fromLat, fromLon, toLat, toLon] as const,

	passenger: {
		favorites: ["me", "favorites"] as const,
		subscriptions: ["me", "subscriptions"] as const,
	},

	driver: {
		all: ["driver"] as const,
		assignments: (p: PageParams) => ["driver", "assignments", p] as const,
		shifts: ["driver", "shifts"] as const,
		current: ["driver", "current"] as const,
		trip: (id: number) => ["driver", "trip", id] as const,
		incidents: (p: PageParams) => ["driver", "incidents", p] as const,
		history: (p: PageParams & DateRangeParams) =>
			["driver", "history", p] as const,
	},
};

/** Branches that hold the signed-in user's own data. */
export const PRIVATE_KEYS = [qk.me, qk.driver.all] as const;
