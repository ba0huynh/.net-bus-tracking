import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/hooks/auth.context";
import { queryClient } from "@/features/query/query-client";
import ShiftDetailWorkerApi from "./shift-detail-worker.api";

export const shiftDetailWorkerKeys = {
	all: ["shift-detail-worker"] as const,
	detail: (shiftId: string) => ["shift-detail-worker", shiftId] as const,
};

export function useShiftDetailWorker(shiftId: string) {
	const { token } = useAuth();
	return useQuery({
		queryKey: shiftDetailWorkerKeys.detail(shiftId),
		queryFn: () =>
			ShiftDetailWorkerApi.getShiftDetailWorker({ shiftId, token: token! }),
		enabled: !!shiftId && !!token,
	});
}

export function invalidateShiftDetailWorker(shiftId: string) {
	return queryClient.invalidateQueries({
		queryKey: shiftDetailWorkerKeys.detail(shiftId),
	});
}
