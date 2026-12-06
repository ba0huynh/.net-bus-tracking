import { useMutation, useQuery } from "@tanstack/react-query";
import { useSession } from "@/features/auth/session";
import { queryClient } from "@/features/query/query-client";
import { isApiError, newIdempotencyKey } from "../client";
import { operationsApi } from "../endpoints/operations";
import { qk } from "../query-keys";
import type {
	CreateIncidentRequest,
	DateRangeParams,
	PageParams,
	TripDetail,
	TripTransition,
} from "../types";

/** Only the signed-in driver's own trips (`trip.read.assigned + ownership`). */

export function useAssignments(params: PageParams = { page: 1, pageSize: 50 }) {
	const { isSignedIn } = useSession();
	return useQuery({
		queryKey: qk.driver.assignments(params),
		queryFn: () => operationsApi.listAssignments(params),
		enabled: isSignedIn,
	});
}

export function useDriverShifts() {
	const { isSignedIn } = useSession();
	return useQuery({
		queryKey: qk.driver.shifts,
		queryFn: () => operationsApi.listShifts(),
		enabled: isSignedIn,
	});
}

/** The trip in hand, or `null` when nothing is current (404). */
export function useCurrentTrip() {
	const { isSignedIn } = useSession();
	return useQuery({
		queryKey: qk.driver.current,
		queryFn: async (): Promise<TripDetail | null> => {
			try {
				return await operationsApi.getCurrentTrip();
			} catch (error) {
				if (isApiError(error) && error.status === 404) return null;
				throw error;
			}
		},
		enabled: isSignedIn,
		staleTime: 10_000,
		refetchInterval: 30_000,
	});
}

export function useDriverTrip(tripId: number | null | undefined) {
	const { isSignedIn } = useSession();
	return useQuery({
		queryKey: qk.driver.trip(tripId ?? 0),
		queryFn: async (): Promise<TripDetail | null> => {
			try {
				return await operationsApi.getDriverTrip(tripId as number);
			} catch (error) {
				if (isApiError(error) && error.status === 404) return null;
				throw error;
			}
		},
		enabled: isSignedIn && !!tripId,
		staleTime: 10_000,
		refetchInterval: 30_000,
	});
}

export function useTripHistory(params: PageParams & DateRangeParams) {
	const { isSignedIn } = useSession();
	return useQuery({
		queryKey: qk.driver.history(params),
		queryFn: () => operationsApi.tripHistory(params),
		enabled: isSignedIn,
	});
}

export function useIncidents(params: PageParams = { page: 1, pageSize: 50 }) {
	const { isSignedIn } = useSession();
	return useQuery({
		queryKey: qk.driver.incidents(params),
		queryFn: () => operationsApi.listIncidents(params),
		enabled: isSignedIn,
	});
}

const refreshDriver = () =>
	queryClient.invalidateQueries({ queryKey: qk.driver.all });

export function useAcceptAssignment() {
	return useMutation({
		mutationFn: (id: number) =>
			operationsApi.acceptAssignment(id, newIdempotencyKey()),
		onSettled: refreshDriver,
		meta: { successMessage: "driver.assignmentAccepted" },
	});
}

export function useAcceptShift() {
	return useMutation({
		mutationFn: (id: number) => operationsApi.acceptShift(id),
		onSettled: refreshDriver,
		meta: { successMessage: "driver.shiftAccepted" },
	});
}

export type TripAction = "start" | "pause" | "resume" | "complete";

/**
 * Start / pause / resume / complete the current trip. Each command carries the
 * version the trip was read at; on success the cached trip takes the new
 * status and version straight away, so the next command is not refused with
 * a version conflict (409) while the refetch is in flight.
 */
export function useTripAction() {
	return useMutation({
		mutationFn: async ({
			trip,
			action,
			reason,
		}: {
			trip: TripDetail;
			action: TripAction;
			reason?: string;
		}): Promise<TripTransition> => {
			const key = newIdempotencyKey();
			const body = { expectedVersion: trip.version };
			switch (action) {
				case "start":
					return operationsApi.startTrip(trip.id, body, key);
				case "pause":
					return operationsApi.pauseTrip(
						trip.id,
						{ ...body, reason: reason ?? "" },
						key,
					);
				case "resume":
					return operationsApi.resumeTrip(trip.id, body, key);
				case "complete":
					return operationsApi.completeTrip(trip.id, body, key);
			}
		},
		onSuccess: (t) => {
			const patch = (old: TripDetail | null | undefined) =>
				old && old.id === t.tripId
					? { ...old, status: t.status, version: t.version }
					: old;
			queryClient.setQueryData<TripDetail | null>(qk.driver.current, patch);
			queryClient.setQueryData<TripDetail | null>(
				qk.driver.trip(t.tripId),
				patch,
			);
		},
		onSettled: refreshDriver,
	});
}

export function useStopEvent() {
	return useMutation({
		mutationFn: ({
			trip,
			stopId,
			stopSequence,
			skipReason,
		}: {
			trip: TripDetail;
			stopId: number;
			stopSequence: number;
			/** Set to skip the stop; arrive otherwise. */
			skipReason?: string;
		}) => {
			const body = { stopId, stopSequence, expectedVersion: trip.version };
			const key = newIdempotencyKey();
			return skipReason
				? operationsApi.skipStop(trip.id, { ...body, reason: skipReason }, key)
				: operationsApi.arriveStop(trip.id, body, key);
		},
		onSuccess: (event) => {
			const patch = (old: TripDetail | null | undefined) =>
				old && old.id === event.tripId
					? { ...old, version: event.tripVersion }
					: old;
			queryClient.setQueryData<TripDetail | null>(qk.driver.current, patch);
			queryClient.setQueryData<TripDetail | null>(
				qk.driver.trip(event.tripId),
				patch,
			);
		},
		onSettled: refreshDriver,
	});
}

export function useReportIncident() {
	return useMutation({
		mutationFn: (body: CreateIncidentRequest) =>
			operationsApi.reportIncident(body),
		onSettled: () =>
			queryClient.invalidateQueries({ queryKey: ["driver", "incidents"] }),
		meta: { successMessage: "driver.incidentReported" },
	});
}
