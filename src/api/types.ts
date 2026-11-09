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
	Pick<User, "displayName" | "preferredLanguage" | "notificationsEnabled">
>;

export type UpdateUserStatusRequest = { status: UserStatus; reason?: string };
export type UpdateUserRolesRequest = { roleIds: string[] };

export type Role = {
	id: string;
	name: string;
	description: string | null;
	permissions: string[];
};

export type UpdateRolePermissionsRequest = { permissionCodes: string[] };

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

export type CreateRouteRequest = {
	code: string;
	name: string;
	description?: string | null;
	color: string;
};
export type UpdateRouteRequest = Partial<CreateRouteRequest>;

export type CreateStopRequest = Omit<Stop, "id">;
export type UpdateStopRequest = Partial<CreateStopRequest>;

export type CreatePatternRequest = {
	routeId: number;
	patternCode: string;
	name: string;
	direction: Direction;
	geometry: LineString;
};
export type UpdatePatternRequest = Partial<
	Omit<CreatePatternRequest, "routeId">
>;

export type ReplacePatternStopsRequest = {
	stops: { stopId: number; sequence: number; distanceMeters: number }[];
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

export type CalendarException = {
	serviceDate: IsoDate;
	exceptionType: Open<"Added" | "Removed">;
};

export type ServiceCalendar = {
	id: number;
	name: string;
	startDate: IsoDate;
	endDate: IsoDate;
	monday: boolean;
	tuesday: boolean;
	wednesday: boolean;
	thursday: boolean;
	friday: boolean;
	saturday: boolean;
	sunday: boolean;
	exceptions: CalendarException[];
	status: PublishStatus;
};

export type CreateCalendarRequest = Omit<ServiceCalendar, "id">;
export type UpdateCalendarRequest = Partial<CreateCalendarRequest>;

export type StopTime = {
	stopId: number;
	sequence: number;
	arrivalSeconds: ServiceSeconds;
	departureSeconds: ServiceSeconds;
};

export type TripPlan = {
	id: number;
	routePatternId: number;
	serviceCalendarId: number;
	publicHeadsign: string;
	plannedStartSeconds: ServiceSeconds;
	status: PublishStatus;
	stopTimes: StopTime[];
};

export type CreateTripPlanRequest = {
	routePatternId: number;
	serviceCalendarId: number;
	publicHeadsign: string;
	plannedStartSeconds: ServiceSeconds;
};
export type UpdateTripPlanRequest = Partial<CreateTripPlanRequest>;

export type ReplaceStopTimesRequest = { stopTimes: StopTime[] };

export type GenerateTripsRequest = { serviceDate: IsoDate };
export type GenerateTripsResult = {
	serviceDate: IsoDate;
	createdCount: number;
	existingCount: number;
};

// ─── FleetWorkforce ──────────────────────────────────────────────────────────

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

export type CreateVehicleRequest = Omit<Vehicle, "id">;
export type UpdateVehicleRequest = Partial<CreateVehicleRequest>;

export type DriverEligibility = Open<"Pending" | "Active" | "Suspended">;

export type Driver = {
	userId: Uuid;
	displayName: string;
	employeeCode: string;
	eligibilityStatus: DriverEligibility;
	licenseReference: string | null;
	approvedAtUtc: IsoDateTime | null;
};

export type CreateDriverRequest = {
	userId: Uuid;
	employeeCode: string;
	eligibilityStatus: DriverEligibility;
	licenseReference?: string | null;
};
export type UpdateDriverRequest = Partial<Omit<CreateDriverRequest, "userId">>;

// ─── Operations ──────────────────────────────────────────────────────────────

export type TripStatus = Open<
	"Scheduled" | "Ready" | "InProgress" | "Paused" | "Completed" | "Cancelled"
>;

export type AssignmentStatus = Open<"Assigned" | "Accepted" | "Cancelled">;

export type Assignment = {
	id: number;
	tripId: number;
	driverUserId: Uuid;
	vehicleId: number;
	startsAtUtc: IsoDateTime;
	endsAtUtc: IsoDateTime;
	status: AssignmentStatus;
	assignedAtUtc: IsoDateTime;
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
};

/** Answer to start / pause / resume / complete and admin commands. */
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

export type AdminTripsParams = PageParams & {
	serviceDate?: IsoDate;
	routeId?: number;
	status?: TripStatus;
};

export type CreateAssignmentRequest = VersionedRequest & {
	driverUserId: Uuid;
	vehicleId: number;
	startsAtUtc: IsoDateTime;
	endsAtUtc: IsoDateTime;
};

export type TripCommand = Open<"Cancel">;
export type TripCommandRequest = VersionedRequest & {
	command: TripCommand;
	reason: string;
	impact?: Impact;
};

export type SnapshotParams = {
	routeId?: number;
	driverUserId?: Uuid;
	freshness?: Freshness;
	status?: string;
};

export type OperationsSnapshot = {
	generatedAtUtc: IsoDateTime;
	counts: {
		inProgress: number;
		paused: number;
		staleVehicles: number;
		offlineVehicles: number;
	};
	vehicles: VehiclePosition[];
	activeAlerts: ServiceAlert[];
};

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

/** Exactly one of routeId / stopId / tripId; startsAtUtc before endsAtUtc. */
export type CreateAlertRequest = {
	title: string;
	body: string;
	severity: AlertSeverity;
	startsAtUtc: IsoDateTime;
	endsAtUtc?: IsoDateTime | null;
	routeId?: number | null;
	stopId?: number | null;
	tripId?: number | null;
};
export type UpdateAlertRequest = Partial<CreateAlertRequest>;

export type PublicAlertsParams = PageParams & { routeId?: number };

export type ReportKind = "on-time" | "trips" | "gps-coverage";

export type ReportParams = DateRangeParams & { routeId?: number };

export type ReportMetric = { name: string; value: number; unit: string };

export type Report = {
	reportType: string;
	fromDate: IsoDate;
	toDate: IsoDate;
	generatedAtUtc: IsoDateTime;
	metrics: ReportMetric[];
};

export type ExportParams = ReportParams & { report: string };

export type AuditLog = {
	id: number;
	actorUserId: Uuid | null;
	action: string;
	entityType: string;
	entityId: string;
	occurredAtUtc: IsoDateTime;
	correlationId: string | null;
	before: unknown;
	after: unknown;
};

export type AuditLogParams = PageParams &
	DateRangeParams & {
		actorUserId?: Uuid;
		action?: string;
		entityType?: string;
		correlationId?: string;
	};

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
