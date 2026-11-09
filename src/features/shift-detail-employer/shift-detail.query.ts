import { useQuery } from "@tanstack/react-query";
import { useAuth } from "@/features/auth/hooks/auth.context";
import ShiftApi from "@/features/shift/api/shift.api";
import { shiftDetailKeys } from "./shift-detail.keys";

/**
 * One shift as its employer sees it: the shift, its slots and its roster.
 *
 * Never taken as fresh: workers apply, leave and answer from their own
 * devices. The socket brings most of that while the app is open, but not what
 * happened while it was closed — so every time a screen opens the shift it is
 * read again, with the copy in hand on screen meanwhile.
 *
 * `fetch: false` only watches the cache: for the rows and sheets inside a
 * screen that has already asked, which should not each ask again as they
 * scroll into view.
 */
export function useShiftDetail(
	shiftId: string | undefined,
	{ fetch = true }: { fetch?: boolean } = {},
) {
	const { token } = useAuth();
	return useQuery({
		queryKey: shiftDetailKeys.detail(shiftId ?? ""),
		queryFn: () => ShiftApi.getDetailEmployer({ id: shiftId!, token: token! }),
		enabled: fetch && !!token && !!shiftId,
		staleTime: 0,
	});
}
