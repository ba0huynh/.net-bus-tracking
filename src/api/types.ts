/**
 * Request and response shapes for the Bus Tracking API, taken from
 * Bus_Tracking_API_Documentation.md (draft 27/10/2026).
 *
 * The doc only gives one example per endpoint, so enum-like fields list the
 * values the doc mentions and stay open (`| (string & {})`) for the rest.
 * Times are UTC ISO strings; dates are `YYYY-MM-DD` service dates.
 */

export type Uuid = string;
/** UTC instant, e.g. `2026-10-26T01:00:00Z`. */
export type IsoDateTime = string;
/** Service date, `YYYY-MM-DD`. */
export type IsoDate = string;
/** Seconds since the start of the service day (28800 = 08:00). */
export type ServiceSeconds = number;

type Open<T extends string> = T | (string & {});

// ─── Common ──────────────────────────────────────────────────────────────────

export type Pagination = {
	page: number;
	pageSize: number;
	totalCount: number;
	totalPages: number;
};

export type Paged<T> = { items: T[]; pagination: Pagination };

/** `page ≥ 1`, `pageSize 1–100`. */
export type PageParams = { page?: number; pageSize?: number };

export type SearchParams = PageParams & { q?: string; status?: string };

/** Body of every error (`application/problem+json`). */
export type ProblemDetails = {
	status: number;
	code: string;
	detail: string;
	errors?: Record<string, string[]>;
};

export type Impact = Open<"Low" | "Medium" | "High">;

// ─── IdentityAccess ──────────────────────────────────────────────────────────

export type UserStatus = Open<"Active" | "Disabled">;
export type RoleName = Open<"Passenger" | "Driver" | "Admin" | "SuperAdmin">;

export type User = {
	id: Uuid;
	displayName: string;
	email: string;
	emailVerified: boolean;
	avatarUrl: string | null;
	status: UserStatus;
	roles: RoleName[];
	permissions: string[];
	preferredLanguage: string | null;
	notificationsEnabled: boolean;
};

/** PATCH: send only the fields that change. */
export type UpdateMeRequest = Partial<
	Pick<User, "displayName" | "notificationsEnabled">
>;

export type CsrfToken = { token: string };

// ─── TransitNetwork ──────────────────────────────────────────────────────────

export type PublishStatus = Open<"Draft" | "Published" | "Archived">;
export type StopStatus = Open<"Active" | "Inactive">;
export type Direction = Open<"Outbound" | "Inbound">;

/** GeoJSON LineString: `[longitude, latitude]` pairs. */
export type LineString = {
	type: "LineString";
	coordinates: [number, number][];
};

export type RouteSummary = {
	id: number;
	code: string;
	name: string;
	color: string;
	status: PublishStatus;
};

export type Stop = {
	id: number;
	code: string;
	name: string;
	address: string | null;
	latitude: number;
	longitude: number;
	isAccessible: boolean;
	status: StopStatus;
};

export type PatternStop = {
	stopId: number;
	sequence: number;
	distanceMeters: number;
	/** Present on reads; absent in the PUT /stops echo. */
	stop?: Stop;
};

export type RoutePattern = {
	id: number;
	routeId: number;
	patternCode: string;
	name: string;
	direction: Direction;
	version: number;
	status: PublishStatus;
	geometry: LineString;
	stops: PatternStop[];
};

export type RouteDetail = RouteSummary & {
	description: string | null;
	patterns: RoutePattern[];
	activeAlerts: ServiceAlert[];
};

export type StopSearchParams = PageParams & {
	q?: string;
	/** Send `lat` and `lon` together for a nearby search. */
	lat?: number;
	lon?: number;
	radiusMeters?: number;
};

// ─── Scheduling ──────────────────────────────────────────────────────────────

export type TimetableDeparture = {
	tripPlanId: number;
	patternId: number;
	headsign: string;
	departureSeconds: ServiceSeconds;
	serviceDate: IsoDate;
};

export type Timetable = {
	routeId: number;
	serviceDate: IsoDate;
	departures: TimetableDeparture[];
};

export type StopTime = {
	stopId: number;
	sequence: number;
	arrivalSeconds: ServiceSeconds;
	departureSeconds: ServiceSeconds;
};

export type VehicleStatus = Open<
	"Available" | "InService" | "Maintenance" | "Retired"
>;

export type Vehicle = {
	id: number;
	fleetNumber: string;
	publicLabel: string;
	plateNumber: string | null;
	capacity: number;
	status: VehicleStatus;
};

/** The public projection of a vehicle on a trip. */
export type VehicleRef = Pick<
	Vehicle,
	"id" | "fleetNumber" | "publicLabel" | "status"
>;

// ─── Operations ──────────────────────────────────────────────────────────────

export type TripStatus = Open<
	| "Planned"
	| "Ready"
	| "InProgress"
	| "Paused"
	| "Completed"
	| "Cancelled"
	| "Aborted"
>;

/** Accepting an assignment also moves a Planned trip to Ready. */
export type AssignmentStatus = Open<
	"Assigned" | "Accepted" | "Cancelled" | "Released"
>;

export type Assignment = {
	id: number;
	tripId: number;
	driverUserId: Uuid;
	vehicleId: number;
	startsAtUtc: IsoDateTime;
	endsAtUtc: IsoDateTime;
	status: AssignmentStatus;
	assignedAtUtc: IsoDateTime;
	releasedAtUtc?: IsoDateTime | null;
};

export type DriverShift = {
	id: number;
	serviceDate: IsoDate;
	routeId: number;
	vehicleId: number;
	assignments: Assignment[];
};

export type TripStopReference = {
	stopId: number;
	sequence: number;
	name: string | null;
};

export type TripLocation = {
	currentStop: TripStopReference | null;
	nextStop: TripStopReference | null;
	lastStop: TripStopReference | null;
	lastStopEventType: Open<"StopArrive" | "StopSkip"> | null;
	lastStopOccurredAtUtc: IsoDateTime | null;
	positionAtUtc: IsoDateTime | null;
	positionFreshUntilUtc: IsoDateTime | null;
};

/** GET /api/v1/trips/{id}: no driver contact details. */
export type PublicTrip = {
	id: number;
	routeId: number;
	routePatternId: number;
	serviceDate: IsoDate;
	publicHeadsign: string;
	status: TripStatus;
	version: number;
	plannedStartAtUtc: IsoDateTime;
	vehicle: VehicleRef | null;
	nextStopId: number | null;
	progressPercent: number | null;
	stopTimesSnapshot: StopTime[];
	direction?: Open<"Outbound" | "Inbound" | "Loop"> | null;
	location?: TripLocation | null;
};

export type UpcomingTripsParams = {
	routeId?: number;
	routePatternId?: number;
	limit?: number;
};

export type PublicUpcomingTrip = {
	id: number;
	routeId: number;
	routeCode: string;
	routeName: string;
	routeColor: string | null;
	routePatternId: number;
	direction: Open<"Outbound" | "Inbound" | "Loop">;
	serviceDate: IsoDate;
	publicHeadsign: string;
	status: TripStatus;
	plannedStartAtUtc: IsoDateTime;
	vehicle: VehicleRef | null;
};

export type TripSummary = {
	id: number;
	tripPlanId: number;
	routeId: number;
	routePatternId: number;
	serviceDate: IsoDate;
	publicHeadsign: string;
	status: TripStatus;
	plannedStartAtUtc: IsoDateTime;
	version: number;
	vehicle: Vehicle | null;
};

export type TripDetail = TripSummary & {
	startedAtUtc: IsoDateTime | null;
	endedAtUtc: IsoDateTime | null;
	nextStopId: number | null;
	progressPercent: number | null;
	stopTimesSnapshot: StopTime[];
	assignment: Assignment | null;
	direction?: Open<"Outbound" | "Inbound" | "Loop"> | null;
	location?: TripLocation | null;
};

/** Answer to start / pause / resume / complete. */
export type TripTransition = {
	tripId: number;
	oldStatus: TripStatus;
	status: TripStatus;
	version: number;
	eventSequence: number;
	occurredAtUtc: IsoDateTime;
};

export type StopEvent = {
	tripId: number;
	eventType: Open<"StopArrive" | "StopSkip">;
	stopId: number;
	stopSequence: number;
	tripVersion: number;
	eventSequence: number;
	occurredAtUtc: IsoDateTime;
};

/** Every trip command carries the version it was read at (optimistic lock). */
export type VersionedRequest = { expectedVersion: number };
export type PauseTripRequest = VersionedRequest & { reason: string };
export type ArriveStopRequest = VersionedRequest & {
	stopId: number;
	stopSequence: number;
};
export type SkipStopRequest = ArriveStopRequest & { reason: string };

export type IncidentCategory = Open<
	"MechanicalIssue" | "Accident" | "Traffic" | "Passenger" | "Other"
>;

export type Incident = {
	id: number;
	tripId: number | null;
	vehicleId: number | null;
	category: IncidentCategory;
	description: string;
	impact: Impact;
	reportedByUserId: Uuid;
	occurredAtUtc: IsoDateTime;
};

export type CreateIncidentRequest = {
	tripId?: number | null;
	category: IncidentCategory;
	description: string;
	impact: Impact;
};

export type DateRangeParams = { fromDate?: IsoDate; toDate?: IsoDate };

// ─── TrackingETA ─────────────────────────────────────────────────────────────

export type Freshness = Open<"Live" | "Stale" | "Offline">;

export type VehiclePosition = {
	vehicleId: number;
	tripId: number;
	latitude: number;
	longitude: number;
	headingDegrees: number | null;
	speedKmh: number | null;
	capturedAtUtc: IsoDateTime;
	receivedAtUtc: IsoDateTime;
	freshness: Freshness;
	version: number;
};

export type RouteVehicles = {
	routeId: number;
	snapshotAtUtc: IsoDateTime;
	vehicles: VehiclePosition[];
};

export type ArrivalStatus = Open<"Live" | "ScheduledOnly" | "Unavailable">;

export type Arrival = {
	tripId: number;
	stopId: number;
	scheduledArrivalAtUtc: IsoDateTime | null;
	/** Null when there is no reliable GPS: show the schedule, not a guess. */
	predictedArrivalAtUtc: IsoDateTime | null;
	calculatedAtUtc: IsoDateTime | null;
	source: Open<"GpsEstimate" | "Schedule">;
	confidence: number | null;
	status: ArrivalStatus;
};

export type StopArrivals = {
	stopId: number;
	snapshotAtUtc: IsoDateTime;
	arrivals: Arrival[];
};

export type LocationSample = {
	latitude: number;
	longitude: number;
	accuracyMeters: number | null;
	headingDegrees: number | null;
	speedKmh: number | null;
	capturedAtUtc: IsoDateTime;
	/** Must increase with every sample of a trip. */
	sequence: number;
};

export type LocationAck = {
	accepted: boolean;
	vehicleId: number;
	tripId: number;
	sequence: number;
	version: number;
	receivedAtUtc: IsoDateTime;
	isUsableForEta: boolean;
};

// ─── PassengerExperience ─────────────────────────────────────────────────────

/** GET /api/v1/journeys query (public). */
export type JourneySearchParams = {
	fromLat: number;
	fromLon: number;
	toLat: number;
	toLon: number;
	/** ISO 8601, at most 24 h ahead; now when left out. */
	departAtUtc?: IsoDateTime;
	/** Stop search radius at each end, 1–3000 m (default 1000). */
	walkRadiusMeters?: number;
	/** 0 = direct only, 1 = at most one transfer (default 1). */
	maxTransfers?: 0 | 1;
	/** 1–10 options (default 5). */
	limit?: number;
};

export type JourneyLegMode = Open<"Walk" | "Wait" | "Bus">;
export type JourneyTimeSource = Open<
	| "StraightLine"
	| "Connection"
	| "Schedule"
	| "GpsEstimate"
	| "GpsAdjustedSchedule"
>;
export type JourneyEmptyReason = Open<
	"NO_ORIGIN_STOPS" | "NO_DESTINATION_STOPS" | "NO_SERVICE"
>;

export type JourneyPoint = { latitude: number; longitude: number };

export type JourneyStop = {
	id: number;
	code: string;
	name: string;
	latitude: number;
	longitude: number;
};

export type JourneyLeg = {
	mode: JourneyLegMode;
	from: JourneyPoint;
	to: JourneyPoint;
	fromStop: JourneyStop | null;
	toStop: JourneyStop | null;
	departureAtUtc: IsoDateTime;
	arrivalAtUtc: IsoDateTime;
	durationSeconds: number;
	/** Walking distance; null for Bus and Wait. */
	distanceMeters: number | null;
	/** Route / trip fields are null for Walk and Wait. */
	routeId: number | null;
	routeCode: string | null;
	routeName: string | null;
	tripId: number | null;
	routePatternId: number | null;
	direction: Open<"Outbound" | "Inbound" | "Loop"> | null;
	headsign: string | null;
	fromSequence: number | null;
	toSequence: number | null;
	timeSource: JourneyTimeSource;
	/** When the ETA was computed; null when only the schedule was used. */
	calculatedAtUtc: IsoDateTime | null;
};

export type JourneyOption = {
	departureAtUtc: IsoDateTime;
	arrivalAtUtc: IsoDateTime;
	durationSeconds: number;
	walkingSeconds: number;
	waitingSeconds: number;
	ridingSeconds: number;
	walkingDistanceMeters: number;
	transfers: number;
	legs: JourneyLeg[];
};

export type JourneySearchResponse = {
	snapshotAtUtc: IsoDateTime;
	departureAtUtc: IsoDateTime;
	searchUntilUtc: IsoDateTime;
	walkingEstimate: string;
	/** Null when there are journeys. */
	emptyReason: JourneyEmptyReason | null;
	journeys: JourneyOption[];
};

export type FavoriteType = Open<"Route" | "Stop">;

export type Favorite = {
	id: number;
	type: FavoriteType;
	routeId: number | null;
	stopId: number | null;
	createdAtUtc: IsoDateTime;
};

/** Exactly one of routeId / stopId. */
export type CreateFavoriteRequest =
	| { type: "Route"; routeId: number }
	| { type: "Stop"; stopId: number };

export type SubscriptionType = Open<"Delay" | "Disruption" | "Arrival">;
/** Notification channel is still to be decided; the doc only shows InApp. */
export type NotificationChannel = Open<"InApp">;

export type Subscription = {
	id: number;
	routeId: number | null;
	stopId: number | null;
	subscriptionType: SubscriptionType;
	channel: NotificationChannel;
	isEnabled: boolean;
	createdAtUtc: IsoDateTime;
};

export type UpsertSubscriptionRequest = {
	routeId?: number | null;
	stopId?: number | null;
	subscriptionType: SubscriptionType;
	channel: NotificationChannel;
	isEnabled: boolean;
};

// ─── AlertsReporting ─────────────────────────────────────────────────────────

export type AlertSeverity = Open<"Info" | "Warning" | "Critical">;
export type AlertStatus = Open<"Draft" | "Published" | "Ended">;

export type ServiceAlert = {
	id: number;
	title: string;
	body: string;
	severity: AlertSeverity;
	status: AlertStatus;
	startsAtUtc: IsoDateTime;
	endsAtUtc: IsoDateTime | null;
	routeId: number | null;
	stopId: number | null;
	tripId: number | null;
	publishedAtUtc?: IsoDateTime | null;
};

export type PublicAlertsParams = PageParams & { routeId?: number };

// ─── SignalR (/hubs/tracking) ────────────────────────────────────────────────

/** Every server event is wrapped like this. */
export type HubEnvelope<T> = {
	eventId: string;
	entityId: string | number;
	version: number;
	occurredAtUtc: IsoDateTime;
	payload: T;
};

export type VehicleLocationUpdatedEvent = {
	vehicleId: number;
	tripId: number;
	latitude: number;
	longitude: number;
	headingDegrees: number | null;
	capturedAtUtc: IsoDateTime;
	freshness: Freshness;
};

export type TripStatusChangedEvent = {
	tripId: number;
	oldStatus: TripStatus;
	newStatus: TripStatus;
};

export type ArrivalPredictionsUpdatedEvent = {
	tripId: number;
	generatedAtUtc: IsoDateTime;
	predictions: {
		stopId: number;
		predictedArrivalAtUtc: IsoDateTime | null;
		status: ArrivalStatus;
	}[];
};

export type ServiceAlertChangedEvent = {
	alertId: number;
	status: AlertStatus;
	severity: AlertSeverity;
	routeId: number | null;
};
